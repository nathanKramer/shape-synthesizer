class Vertex {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 6;
        this.selected = false;
        this.dragging = false;
    }
    
    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.selected ? '#4caf50' : '#ff6b6b';
        ctx.fill();
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    
    contains(x, y) {
        const dx = x - this.x;
        const dy = y - this.y;
        return Math.sqrt(dx * dx + dy * dy) <= this.radius;
    }
    
    moveTo(x, y) {
        this.x = x;
        this.y = y;
    }
}

class CenterPoint {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 3;
    }
    
    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#333';
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.stroke();
    }
    
    moveTo(x, y) {
        this.x = x;
        this.y = y;
    }
}

class Shape {
    constructor() {
        this.vertices = [];
        this.closed = false;
        this.centerPoint = null;
    }
    
    addVertex(x, y) {
        const vertex = new Vertex(x, y);
        this.vertices.push(vertex);
        return vertex;
    }
    
    removeVertex(vertex) {
        const index = this.vertices.indexOf(vertex);
        if (index !== -1) {
            this.vertices.splice(index, 1);
        }
    }
    
    getVertexAt(x, y) {
        for (let i = this.vertices.length - 1; i >= 0; i--) {
            if (this.vertices[i].contains(x, y)) {
                return this.vertices[i];
            }
        }
        return null;
    }
    
    draw(ctx, selectedAngle = null) {
        if (this.vertices.length < 2) {
            if (this.centerPoint) {
                this.centerPoint.draw(ctx);
            }
            this.vertices.forEach(vertex => vertex.draw(ctx));
            return;
        }
        
        ctx.beginPath();
        ctx.moveTo(this.vertices[0].x, this.vertices[0].y);
        
        for (let i = 1; i < this.vertices.length; i++) {
            ctx.lineTo(this.vertices[i].x, this.vertices[i].y);
        }
        
        if (this.closed && this.vertices.length > 2) {
            ctx.closePath();
            ctx.fillStyle = 'rgba(135, 206, 235, 0.3)';
            ctx.fill();
        }
        
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        this.vertices.forEach(vertex => vertex.draw(ctx));
        
        if (this.centerPoint) {
            this.centerPoint.draw(ctx);
        }
        
        // Draw angle indicator if selected
        if (selectedAngle !== null && this.centerPoint && this.closed) {
            this.drawAngleIndicator(ctx, selectedAngle);
        }
    }
    
    drawAngleIndicator(ctx, angle) {
        if (!this.centerPoint) return;
        
        const centerX = this.centerPoint.x;
        const centerY = this.centerPoint.y;
        
        // Calculate the radius to draw the indicator line
        const maxRadius = Math.max(
            ...this.vertices.map(v => {
                const dx = v.x - centerX;
                const dy = v.y - centerY;
                return Math.sqrt(dx * dx + dy * dy);
            })
        );
        
        // Extend line beyond the shape
        const indicatorRadius = maxRadius + 30;
        
        // Calculate end point of the indicator line
        const endX = centerX + Math.cos(angle) * indicatorRadius;
        const endY = centerY + Math.sin(angle) * indicatorRadius;
        
        // Draw the indicator line
        ctx.save();
        ctx.strokeStyle = '#ff6b6b';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        
        // Draw a small circle at the end
        ctx.setLineDash([]);
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(endX, endY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    
    close() {
        if (this.vertices.length > 2) {
            this.closed = true;
        }
    }
    
    clear() {
        this.vertices = [];
        this.closed = false;
        this.centerPoint = null;
    }
    
    setCenterPoint(x, y) {
        this.centerPoint = new CenterPoint(x, y);
    }
    
    createCircle(centerX, centerY, radius, numVertices = 16) {
        this.clear();
        this.setCenterPoint(centerX, centerY);
        
        for (let i = 0; i < numVertices; i++) {
            const angle = (i / numVertices) * Math.PI * 2;
            const x = centerX + Math.cos(angle) * radius;
            const y = centerY + Math.sin(angle) * radius;
            this.addVertex(x, y);
        }
        
        this.closed = true;
    }
    
    deselectAll() {
        this.vertices.forEach(vertex => vertex.selected = false);
    }
}

class AudioSynthesizer {
    constructor() {
        this.audioContext = null;
        this.oscillators = [];
        this.gainNodes = [];
        this.masterGain = null;
        this.analyser = null;
        this.isPlaying = false;
        this.baseFrequency = 220;
        this.volume = 0.5;
        this.maxHarmonics = 20;
    }
    
    async initAudio() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.audioContext.createGain();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.masterGain.connect(this.analyser);
            this.analyser.connect(this.audioContext.destination);
            this.masterGain.gain.value = this.volume;
        }
        
        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }
    }
    
    computeFourierCoefficients(vertices, centerPoint) {
        if (!vertices || vertices.length < 3) return [];
        
        const coefficients = [];
        const numSamples = vertices.length;
        
        // Convert vertices to polar coordinates relative to center
        const polarPoints = vertices.map(vertex => {
            const dx = vertex.x - centerPoint.x;
            const dy = vertex.y - centerPoint.y;
            const radius = Math.sqrt(dx * dx + dy * dy);
            let angle = Math.atan2(dy, dx);
            if (angle < 0) angle += 2 * Math.PI;
            return { radius, angle };
        });
        
        // Sort by angle to ensure proper ordering
        polarPoints.sort((a, b) => a.angle - b.angle);
        
        // Compute Fourier coefficients for the radius function
        for (let k = 0; k < Math.min(this.maxHarmonics, Math.floor(numSamples / 2)); k++) {
            let realPart = 0;
            let imagPart = 0;
            
            for (let n = 0; n < numSamples; n++) {
                const angle = (2 * Math.PI * n) / numSamples;
                const radius = polarPoints[n % polarPoints.length].radius;
                
                realPart += radius * Math.cos(k * angle);
                imagPart -= radius * Math.sin(k * angle);
            }
            
            realPart /= numSamples;
            imagPart /= numSamples;
            
            const magnitude = Math.sqrt(realPart * realPart + imagPart * imagPart);
            const phase = Math.atan2(imagPart, realPart);
            
            if (magnitude > 0.1) { // Filter out very small coefficients
                coefficients.push({
                    frequency: k === 0 ? 1 : k,
                    magnitude: magnitude / 100, // Normalize
                    phase: phase
                });
            }
        }
        
        return coefficients;
    }
    
    async startSynthesis(coefficients) {
        await this.initAudio();
        this.stopSynthesis();
        
        this.oscillators = [];
        this.gainNodes = [];
        
        coefficients.forEach((coeff, index) => {
            if (coeff.magnitude > 0) {
                const oscillator = this.audioContext.createOscillator();
                const gainNode = this.audioContext.createGain();
                
                oscillator.frequency.value = this.baseFrequency * coeff.frequency;
                oscillator.type = 'sine';
                
                // Use magnitude as amplitude, with some scaling
                gainNode.gain.value = Math.min(coeff.magnitude * 0.3, 0.2);
                
                oscillator.connect(gainNode);
                gainNode.connect(this.masterGain);
                
                oscillator.start();
                
                this.oscillators.push(oscillator);
                this.gainNodes.push(gainNode);
            }
        });
        
        this.isPlaying = true;
    }
    
    stopSynthesis() {
        this.oscillators.forEach(osc => {
            try {
                osc.stop();
            } catch (e) {
                // Oscillator already stopped
            }
        });
        this.oscillators = [];
        this.gainNodes = [];
        this.isPlaying = false;
    }
    
    setVolume(volume) {
        this.volume = volume;
        if (this.masterGain) {
            this.masterGain.gain.value = volume;
        }
    }
    
    setBaseFrequency(frequency) {
        this.baseFrequency = frequency;
    }
    
    getFrequencyData() {
        if (!this.analyser) return new Uint8Array(128);
        
        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        this.analyser.getByteFrequencyData(dataArray);
        return dataArray;
    }
    
    generateWaveform(coefficients, sampleCount = 512) {
        const waveform = new Float32Array(sampleCount);
        
        if (!coefficients || coefficients.length === 0) {
            return waveform; // Return silence if no coefficients
        }
        
        // Generate one cycle of the waveform by summing all harmonics
        for (let i = 0; i < sampleCount; i++) {
            const t = (i / sampleCount) * 2 * Math.PI; // One full cycle
            let sample = 0;
            
            for (const coeff of coefficients) {
                // Add each harmonic: amplitude * sin(frequency * t + phase)
                sample += coeff.magnitude * Math.sin(coeff.frequency * t + coeff.phase);
            }
            
            waveform[i] = sample;
        }
        
        // Normalize the waveform to prevent clipping
        const maxAmplitude = Math.max(...waveform.map(Math.abs));
        if (maxAmplitude > 0) {
            for (let i = 0; i < sampleCount; i++) {
                waveform[i] /= maxAmplitude;
            }
        }
        
        return waveform;
    }
}

class ShapeEditor {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.shape = new Shape();
        this.draggedVertex = null;
        this.selectedVertex = null;
        this.synthesizer = new AudioSynthesizer();
        this.spectrumCanvas = document.getElementById('spectrumCanvas');
        this.spectrumCtx = this.spectrumCanvas.getContext('2d');
        this.waveformCanvas = document.getElementById('waveformCanvas');
        this.waveformCtx = this.waveformCanvas.getContext('2d');
        this.animationId = null;
        this.currentCoefficients = [];
        this.selectedAngle = null; // Angle selected from waveform click
        
        this.setupEventListeners();
        this.setupUI();
        this.createInitialShape();
        this.draw();
        this.startSpectrumAnimation();
    }
    
    setupEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        
        this.waveformCanvas.addEventListener('click', (e) => this.handleWaveformClick(e));
    }
    
    setupUI() {
        document.getElementById('clearBtn').addEventListener('click', () => {
            this.shape.clear();
            this.selectedVertex = null;
            this.selectedAngle = null;
            this.synthesizer.stopSynthesis();
            this.updatePlayButton();
            this.updateUI();
            this.draw();
        });
        
        document.getElementById('resetBtn').addEventListener('click', () => {
            this.selectedVertex = null;
            this.selectedAngle = null;
            this.createInitialShape();
            this.updateAudio();
            this.draw();
        });
        
        document.getElementById('closeShapeBtn').addEventListener('click', () => {
            this.shape.close();
            this.draw();
        });
        
        document.getElementById('deleteVertexBtn').addEventListener('click', () => {
            if (this.selectedVertex) {
                this.shape.removeVertex(this.selectedVertex);
                this.selectedVertex = null;
                this.updateAudio();
                this.updateUI();
                this.draw();
            }
        });
        
        // Audio controls
        document.getElementById('playBtn').addEventListener('click', () => {
            this.toggleAudio();
        });
        
        const volumeSlider = document.getElementById('volumeSlider');
        const volumeValue = document.getElementById('volumeValue');
        volumeSlider.addEventListener('input', (e) => {
            const volume = e.target.value / 100;
            this.synthesizer.setVolume(volume);
            volumeValue.textContent = `${e.target.value}%`;
        });
        
        const frequencySlider = document.getElementById('frequencySlider');
        const frequencyValue = document.getElementById('frequencyValue');
        frequencySlider.addEventListener('input', (e) => {
            this.synthesizer.setBaseFrequency(parseInt(e.target.value));
            frequencyValue.textContent = `${e.target.value} Hz`;
            this.updateAudio();
        });
    }
    
    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }
    
    handleMouseDown(e) {
        const pos = this.getMousePos(e);
        const vertex = this.shape.getVertexAt(pos.x, pos.y);
        
        if (vertex) {
            this.shape.deselectAll();
            vertex.selected = true;
            vertex.dragging = true;
            this.draggedVertex = vertex;
            this.selectedVertex = vertex;
        } else {
            this.shape.deselectAll();
            this.selectedVertex = null;
            
            if (!this.shape.closed) {
                this.shape.addVertex(pos.x, pos.y);
                this.updateAudio();
            }
        }
        
        this.updateUI();
        this.draw();
    }
    
    handleMouseMove(e) {
        if (this.draggedVertex) {
            const pos = this.getMousePos(e);
            this.draggedVertex.moveTo(pos.x, pos.y);
            this.updateAudio();
            this.draw();
        }
    }
    
    handleMouseUp(e) {
        if (this.draggedVertex) {
            this.draggedVertex.dragging = false;
            this.draggedVertex = null;
        }
    }
    
    handleWaveformClick(e) {
        const rect = this.waveformCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const width = this.waveformCanvas.width;
        
        // Convert X position to angle (0 to 2π)
        const normalizedX = x / width;
        this.selectedAngle = normalizedX * 2 * Math.PI;
        
        this.draw(); // Redraw to show the indicator
    }
    
    updateUI() {
        document.getElementById('vertexCount').textContent = `Vertices: ${this.shape.vertices.length}`;
        document.getElementById('deleteVertexBtn').disabled = !this.selectedVertex;
    }
    
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.shape.draw(this.ctx, this.selectedAngle);
    }
    
    createInitialShape() {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const radius = 100;
        this.shape.createCircle(centerX, centerY, radius);
        this.updateWaveformPreview();
        this.updateUI();
    }
    
    async toggleAudio() {
        if (this.synthesizer.isPlaying) {
            this.synthesizer.stopSynthesis();
        } else {
            await this.startAudio();
        }
        this.updatePlayButton();
    }
    
    async startAudio() {
        if (this.shape.vertices.length < 3 || !this.shape.centerPoint) return;
        
        const coefficients = this.synthesizer.computeFourierCoefficients(
            this.shape.vertices, 
            this.shape.centerPoint
        );
        
        this.currentCoefficients = coefficients;
        
        if (coefficients.length > 0) {
            await this.synthesizer.startSynthesis(coefficients);
        }
    }
    
    updateAudio() {
        if (this.synthesizer.isPlaying) {
            this.startAudio();
        } else {
            // Update waveform preview even when not playing
            this.updateWaveformPreview();
        }
    }
    
    updateWaveformPreview() {
        if (this.shape.vertices.length < 3 || !this.shape.centerPoint) {
            this.currentCoefficients = [];
            return;
        }
        
        this.currentCoefficients = this.synthesizer.computeFourierCoefficients(
            this.shape.vertices, 
            this.shape.centerPoint
        );
    }
    
    updatePlayButton() {
        const playBtn = document.getElementById('playBtn');
        if (this.synthesizer.isPlaying) {
            playBtn.textContent = '⏹ Stop';
            playBtn.classList.add('playing');
        } else {
            playBtn.textContent = '▶ Play';
            playBtn.classList.remove('playing');
        }
    }
    
    startSpectrumAnimation() {
        const animate = () => {
            this.drawSpectrum();
            this.drawWaveform();
            this.animationId = requestAnimationFrame(animate);
        };
        animate();
    }
    
    drawSpectrum() {
        const frequencyData = this.synthesizer.getFrequencyData();
        const width = this.spectrumCanvas.width;
        const height = this.spectrumCanvas.height;
        
        this.spectrumCtx.clearRect(0, 0, width, height);
        
        // Background
        this.spectrumCtx.fillStyle = '#f8f9fa';
        this.spectrumCtx.fillRect(0, 0, width, height);
        
        if (!this.synthesizer.isPlaying) {
            this.spectrumCtx.fillStyle = '#666';
            this.spectrumCtx.font = '12px Arial';
            this.spectrumCtx.textAlign = 'center';
            this.spectrumCtx.fillText('Spectrum', width / 2, height / 2);
            return;
        }
        
        // Draw frequency bars
        const barWidth = width / frequencyData.length;
        this.spectrumCtx.fillStyle = '#007bff';
        
        for (let i = 0; i < frequencyData.length; i++) {
            const barHeight = (frequencyData[i] / 255) * height;
            this.spectrumCtx.fillRect(
                i * barWidth,
                height - barHeight,
                barWidth - 1,
                barHeight
            );
        }
    }
    
    drawWaveform() {
        const width = this.waveformCanvas.width;
        const height = this.waveformCanvas.height;
        
        this.waveformCtx.clearRect(0, 0, width, height);
        
        // Background
        this.waveformCtx.fillStyle = '#f8f9fa';
        this.waveformCtx.fillRect(0, 0, width, height);
        
        // Grid lines
        this.waveformCtx.strokeStyle = '#ddd';
        this.waveformCtx.lineWidth = 1;
        
        // Center line
        this.waveformCtx.beginPath();
        this.waveformCtx.moveTo(0, height / 2);
        this.waveformCtx.lineTo(width, height / 2);
        this.waveformCtx.stroke();
        
        // Quarter lines
        this.waveformCtx.beginPath();
        this.waveformCtx.moveTo(0, height / 4);
        this.waveformCtx.lineTo(width, height / 4);
        this.waveformCtx.moveTo(0, (3 * height) / 4);
        this.waveformCtx.lineTo(width, (3 * height) / 4);
        this.waveformCtx.stroke();
        
        if (!this.currentCoefficients || this.currentCoefficients.length === 0) {
            this.waveformCtx.fillStyle = '#666';
            this.waveformCtx.font = '12px Arial';
            this.waveformCtx.textAlign = 'center';
            this.waveformCtx.fillText('Waveform', width / 2, height / 2 - 10);
            return;
        }
        
        // Generate and draw waveform
        const waveform = this.synthesizer.generateWaveform(this.currentCoefficients, width);
        
        this.waveformCtx.strokeStyle = '#007bff';
        this.waveformCtx.lineWidth = 2;
        this.waveformCtx.beginPath();
        
        for (let i = 0; i < waveform.length; i++) {
            const x = i;
            const y = height / 2 + (waveform[i] * height / 2 * 0.8); // Scale to 80% of canvas height
            
            if (i === 0) {
                this.waveformCtx.moveTo(x, y);
            } else {
                this.waveformCtx.lineTo(x, y);
            }
        }
        
        this.waveformCtx.stroke();
        
        // Draw click indicator on waveform
        if (this.selectedAngle !== null) {
            const clickX = (this.selectedAngle / (2 * Math.PI)) * width;
            
            this.waveformCtx.strokeStyle = '#ff6b6b';
            this.waveformCtx.lineWidth = 2;
            this.waveformCtx.setLineDash([3, 3]);
            this.waveformCtx.beginPath();
            this.waveformCtx.moveTo(clickX, 0);
            this.waveformCtx.lineTo(clickX, height);
            this.waveformCtx.stroke();
            this.waveformCtx.setLineDash([]);
        }
    }
    
}

document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas');
    const editor = new ShapeEditor(canvas);
});