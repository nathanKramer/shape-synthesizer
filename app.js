class Vertex {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.selected = false;
        this.dragging = false;
    }
    
    distanceTo(x, y) {
        const dx = this.x - x;
        const dy = this.y - y;
        return Math.sqrt(dx * dx + dy * dy);
    }
    
    moveTo(x, y) {
        this.x = x;
        this.y = y;
    }
    
    draw(ctx) {
        const radius = this.selected ? 8 : 6;
        const color = this.selected ? '#ff6b6b' : '#333';
        
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
        ctx.fill();
        
        if (this.selected) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }
}

class CenterPoint {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.visible = true;
    }
    
    draw(ctx) {
        if (!this.visible) return;
        
        ctx.fillStyle = '#007bff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw crosshair
        ctx.strokeStyle = '#007bff';
        ctx.lineWidth = 1;
        const size = 8;
        ctx.beginPath();
        ctx.moveTo(this.x - size, this.y);
        ctx.lineTo(this.x + size, this.y);
        ctx.moveTo(this.x, this.y - size);
        ctx.lineTo(this.x, this.y + size);
        ctx.stroke();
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
        this.updateCenterPoint();
        
        // Auto-close when we have at least 3 vertices and click near the first vertex
        if (this.vertices.length >= 3) {
            const firstVertex = this.vertices[0];
            if (vertex.distanceTo(firstVertex.x, firstVertex.y) < 15) {
                this.vertices.pop(); // Remove the last vertex
                this.closed = true;
            }
        }
        
        return vertex;
    }
    
    removeVertex(vertex) {
        const index = this.vertices.indexOf(vertex);
        if (index > -1) {
            this.vertices.splice(index, 1);
            this.updateCenterPoint();
            
            // Unclose the shape if we have fewer than 3 vertices
            if (this.vertices.length < 3) {
                this.closed = false;
            }
        }
    }
    
    clear() {
        this.vertices = [];
        this.closed = false;
        this.centerPoint = null;
    }
    
    close() {
        if (this.vertices.length >= 3) {
            this.closed = true;
        }
    }
    
    updateCenterPoint() {
        if (this.vertices.length === 0) {
            this.centerPoint = null;
            return;
        }
        
        const sumX = this.vertices.reduce((sum, v) => sum + v.x, 0);
        const sumY = this.vertices.reduce((sum, v) => sum + v.y, 0);
        const centerX = sumX / this.vertices.length;
        const centerY = sumY / this.vertices.length;
        
        if (this.centerPoint) {
            this.centerPoint.x = centerX;
            this.centerPoint.y = centerY;
        } else {
            this.centerPoint = new CenterPoint(centerX, centerY);
        }
    }
    
    getVertexAt(x, y, tolerance = 12) {
        for (let vertex of this.vertices) {
            if (vertex.distanceTo(x, y) <= tolerance) {
                return vertex;
            }
        }
        return null;
    }
    
    getEdgeAt(x, y, tolerance = 8) {
        if (this.vertices.length < 2) return null;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const v1 = this.vertices[i];
            const v2 = this.vertices[(i + 1) % this.vertices.length];
            
            // Don't check the edge after the last vertex if shape is not closed
            if (!this.closed && i === this.vertices.length - 1) break;
            
            const distance = this.distanceToLineSegment(x, y, v1.x, v1.y, v2.x, v2.y);
            if (distance <= tolerance) {
                return {
                    index: i,
                    vertex1: v1,
                    vertex2: v2
                };
            }
        }
        return null;
    }
    
    distanceToLineSegment(px, py, x1, y1, x2, y2) {
        const A = px - x1;
        const B = py - y1;
        const C = x2 - x1;
        const D = y2 - y1;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        
        if (lenSq === 0) return Math.sqrt(A * A + B * B);
        
        let param = dot / lenSq;
        
        let xx, yy;
        
        if (param < 0) {
            xx = x1;
            yy = y1;
        } else if (param > 1) {
            xx = x2;
            yy = y2;
        } else {
            xx = x1 + param * C;
            yy = y1 + param * D;
        }
        
        const dx = px - xx;
        const dy = py - yy;
        return Math.sqrt(dx * dx + dy * dy);
    }
    
    insertVertexOnEdge(x, y) {
        const edge = this.getEdgeAt(x, y, 15);
        if (!edge) return null;
        
        const newVertex = new Vertex(x, y);
        this.vertices.splice(edge.index + 1, 0, newVertex);
        this.updateCenterPoint();
        return newVertex;
    }
    
    deselectAll() {
        this.vertices.forEach(vertex => vertex.selected = false);
    }
    
    isPointInside(x, y) {
        if (!this.closed || this.vertices.length < 3) return false;
        
        let inside = false;
        for (let i = 0, j = this.vertices.length - 1; i < this.vertices.length; j = i++) {
            const xi = this.vertices[i].x;
            const yi = this.vertices[i].y;
            const xj = this.vertices[j].x;
            const yj = this.vertices[j].y;
            
            if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
                inside = !inside;
            }
        }
        return inside;
    }
    
    moveShape(deltaX, deltaY) {
        this.vertices.forEach(vertex => {
            vertex.x += deltaX;
            vertex.y += deltaY;
        });
        this.updateCenterPoint();
    }
    
    rotateShape(angle, center) {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        
        this.vertices.forEach(vertex => {
            const x = vertex.x - center.x;
            const y = vertex.y - center.y;
            
            vertex.x = center.x + (x * cos - y * sin);
            vertex.y = center.y + (x * sin + y * cos);
        });
        
        this.updateCenterPoint();
    }
    
    scaleShape(scaleFactor, center) {
        this.vertices.forEach(vertex => {
            const x = vertex.x - center.x;
            const y = vertex.y - center.y;
            
            vertex.x = center.x + (x * scaleFactor);
            vertex.y = center.y + (y * scaleFactor);
        });
        
        this.updateCenterPoint();
    }
    
    draw(ctx, selectedAngle = null, isDragging = false, isRotating = false, isResizing = false) {
        if (this.vertices.length === 0) return;
        
        // Draw shape outline
        ctx.strokeStyle = this.closed ? '#333' : '#999';
        ctx.lineWidth = 2;
        ctx.beginPath();
        
        this.vertices.forEach((vertex, index) => {
            if (index === 0) {
                ctx.moveTo(vertex.x, vertex.y);
            } else {
                ctx.lineTo(vertex.x, vertex.y);
            }
        });
        
        if (this.closed) {
            ctx.closePath();
        }
        
        ctx.stroke();
        
        // Fill shape if closed
        if (this.closed && this.vertices.length >= 3) {
            ctx.fillStyle = 'rgba(0, 123, 255, 0.1)';
            ctx.fill();
        }
        
        // Draw vertices
        this.vertices.forEach(vertex => vertex.draw(ctx));
        
        // Draw center point
        if (this.centerPoint) {
            this.centerPoint.draw(ctx);
        }
        
        // Draw angle indicator if selected
        if (selectedAngle !== null && this.centerPoint && this.closed) {
            const radius = 50;
            const endX = this.centerPoint.x + Math.cos(selectedAngle) * radius;
            const endY = this.centerPoint.y + Math.sin(selectedAngle) * radius;
            
            ctx.strokeStyle = '#ff6b6b';
            ctx.lineWidth = 2;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(this.centerPoint.x, this.centerPoint.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            ctx.setLineDash([]);
            
            // Draw angle indicator dot
            ctx.fillStyle = '#ff6b6b';
            ctx.beginPath();
            ctx.arc(endX, endY, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Visual feedback for interaction modes
        if (isDragging && this.centerPoint) {
            ctx.strokeStyle = isRotating ? '#ff9f00' : (isResizing ? '#9f00ff' : '#00ff9f');
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            
            if (isRotating) {
                // Draw rotation circle
                const maxDistance = Math.max(...this.vertices.map(v => 
                    Math.sqrt((v.x - this.centerPoint.x) ** 2 + (v.y - this.centerPoint.y) ** 2)
                ));
                ctx.arc(this.centerPoint.x, this.centerPoint.y, maxDistance, 0, Math.PI * 2);
            } else if (isResizing) {
                // Draw resize indicators
                const bounds = this.getBounds();
                ctx.rect(bounds.left, bounds.top, bounds.width, bounds.height);
            } else {
                // Draw move outline
                this.vertices.forEach((vertex, index) => {
                    if (index === 0) {
                        ctx.moveTo(vertex.x, vertex.y);
                    } else {
                        ctx.lineTo(vertex.x, vertex.y);
                    }
                });
                if (this.closed) ctx.closePath();
            }
            
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }
    
    getBounds() {
        if (this.vertices.length === 0) return { left: 0, top: 0, width: 0, height: 0 };
        
        let minX = this.vertices[0].x;
        let maxX = this.vertices[0].x;
        let minY = this.vertices[0].y;
        let maxY = this.vertices[0].y;
        
        this.vertices.forEach(vertex => {
            minX = Math.min(minX, vertex.x);
            maxX = Math.max(maxX, vertex.x);
            minY = Math.min(minY, vertex.y);
            maxY = Math.max(maxY, vertex.y);
        });
        
        return {
            left: minX,
            top: minY,
            width: maxX - minX,
            height: maxY - minY
        };
    }
}

class Layer {
    constructor(id, name = null) {
        this.id = id;
        this.name = name || `Layer ${id}`;
        this.shape = new Shape();
        this.isActive = false;
        this.isVisible = true;
        this.isSubtractive = false;
        this.opacity = 1.0;
        this.frequency = 220; // Default base frequency (A3)
        this.pan = 0; // Pan value from -1 (left) to 1 (right)
        this.envelope = {
            attack: 0.1,
            decay: 0.2,
            sustain: 0.7,
            release: 0.5
        };
    }
    
    clear() {
        this.shape.clear();
    }
    
    createCircle(centerX, centerY, radius, segments = 8) {
        this.clear();
        
        for (let i = 0; i < segments; i++) {
            const angle = (i / segments) * 2 * Math.PI;
            const x = centerX + Math.cos(angle) * radius;
            const y = centerY + Math.sin(angle) * radius;
            this.shape.addVertex(x, y);
        }
        
        this.shape.closed = true;
        this.shape.updateCenterPoint();
    }
    
    createSquare(centerX, centerY, size) {
        this.clear();
        
        const halfSize = size / 2;
        this.shape.addVertex(centerX - halfSize, centerY - halfSize); // Top-left
        this.shape.addVertex(centerX + halfSize, centerY - halfSize); // Top-right
        this.shape.addVertex(centerX + halfSize, centerY + halfSize); // Bottom-right
        this.shape.addVertex(centerX - halfSize, centerY + halfSize); // Bottom-left
        
        this.shape.closed = true;
        this.shape.updateCenterPoint();
    }
    
    draw(ctx, selectedAngle = null, isDragging = false, isRotating = false, isResizing = false) {
        ctx.save();
        
        // Apply layer opacity
        ctx.globalAlpha = this.opacity;
        
        // Draw the shape with layer-specific styling
        const originalStrokeStyle = ctx.strokeStyle;
        const originalLineWidth = ctx.lineWidth;
        
        if (this.isActive) {
            // Highlight active layer
            ctx.strokeStyle = '#007bff';
            ctx.lineWidth = 3;
        }
        
        this.shape.draw(ctx, selectedAngle, isDragging, isRotating, isResizing);
        
        // Draw layer indicator
        if (this.isSubtractive && this.shape.vertices.length > 0) {
            const firstVertex = this.shape.vertices[0];
            ctx.fillStyle = '#ff6b6b';
            ctx.font = 'bold 16px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('-', firstVertex.x - 20, firstVertex.y - 10);
        }
        
        ctx.restore();
    }
}

class AudioSynthesizer {
    constructor() {
        this.audioContext = null;
        this.masterGain = null;
        this.oscillators = [];
        this.analyser = null;
        this.isPlaying = false;
        this.maxHarmonics = 20;
    }
    
    async initAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.audioContext.createGain();
            this.masterGain.gain.value = 0.3;
            this.masterGain.connect(this.audioContext.destination);
            
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.masterGain.connect(this.analyser);
            
            console.log('Audio context initialized');
        } catch (error) {
            console.error('Error initializing audio:', error);
        }
    }
    
    async startSynthesis(coefficients) {
        if (!this.audioContext) {
            await this.initAudio();
        }
        
        this.stopSynthesis();
        
        coefficients.forEach(coeff => {
            if (coeff.magnitude > 0) {
                const oscillator = this.audioContext.createOscillator();
                const gainNode = this.audioContext.createGain();
                
                // Create stereo panning
                const channelSplitter = this.audioContext.createChannelSplitter(2);
                const channelMerger = this.audioContext.createChannelMerger(2);
                const leftGain = this.audioContext.createGain();
                const rightGain = this.audioContext.createGain();
                
                oscillator.frequency.value = coeff.frequency;
                oscillator.type = 'sine';
                
                const baseGain = Math.min(Math.abs(coeff.magnitude) * 0.5, 0.3);
                
                // Apply ADSR envelope
                this.applyEnvelope(gainNode, coeff.envelope, baseGain);
                
                // Calculate left/right gain based on pan (-1 = left, 0 = center, 1 = right)
                const panValue = coeff.pan || 0;
                const leftAmount = (1 - panValue) * 0.5;
                const rightAmount = (1 + panValue) * 0.5;
                
                leftGain.gain.value = leftAmount;
                rightGain.gain.value = rightAmount;
                
                console.log(`Pan ${panValue}: Left=${leftAmount.toFixed(2)}, Right=${rightAmount.toFixed(2)} for ${coeff.frequency}Hz`);
                
                // Audio routing: oscillator -> gainNode -> splitter -> [leftGain, rightGain] -> merger -> masterGain
                oscillator.connect(gainNode);
                gainNode.connect(channelSplitter);
                
                // Connect splitter outputs to separate gain controls
                channelSplitter.connect(leftGain, 0); // Left channel
                channelSplitter.connect(rightGain, 0); // Right channel (use same mono source)
                
                // Connect gains to merger inputs
                leftGain.connect(channelMerger, 0, 0); // to left output
                rightGain.connect(channelMerger, 0, 1); // to right output
                
                // Connect merger to master gain
                channelMerger.connect(this.masterGain);
                
                oscillator.start();
                this.oscillators.push(oscillator);
            }
        });
        
        this.isPlaying = true;
    }
    
    applyEnvelope(gainNode, envelope, targetGain) {
        const now = this.audioContext.currentTime;
        const { attack, decay, sustain, release } = envelope;
        
        // Start from 0
        gainNode.gain.setValueAtTime(0, now);
        
        // Attack phase: ramp up to target gain
        gainNode.gain.linearRampToValueAtTime(targetGain, now + attack);
        
        // Decay phase: ramp down to sustain level
        gainNode.gain.linearRampToValueAtTime(targetGain * sustain, now + attack + decay);
        
        // Sustain phase is maintained until release
        // Note: For continuous synthesis, we don't schedule the release here
        // Release will be handled when stopping the synthesis
    }
    
    stopSynthesis() {
        if (this.audioContext) {
            const now = this.audioContext.currentTime;
            
            this.oscillators.forEach(osc => {
                try {
                    osc.stop(now + 0.1);
                } catch (e) {
                    // Oscillator might already be stopped
                }
            });
        }
        
        this.oscillators = [];
        this.isPlaying = false;
    }
    
    setVolume(volume) {
        if (this.masterGain) {
            this.masterGain.gain.value = volume;
        }
    }
    
    getFrequencyData() {
        if (!this.analyser) return new Uint8Array(0);
        
        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        this.analyser.getByteFrequencyData(dataArray);
        return dataArray;
    }
    
    computeFourierCoefficients(vertices, centerPoint) {
        if (vertices.length < 3 || !centerPoint) return [];
        
        // Convert vertices to polar coordinates
        const polarPoints = vertices.map(vertex => {
            const dx = vertex.x - centerPoint.x;
            const dy = vertex.y - centerPoint.y;
            const radius = Math.sqrt(dx * dx + dy * dy);
            let angle = Math.atan2(dy, dx);
            
            // Normalize angle to [0, 2π]
            if (angle < 0) angle += 2 * Math.PI;
            
            return { angle, radius };
        });
        
        // Sort by angle to ensure proper ordering
        polarPoints.sort((a, b) => a.angle - b.angle);
        
        const coefficients = [];
        const N = polarPoints.length;
        
        // Compute DFT coefficients
        for (let k = 1; k <= this.maxHarmonics; k++) {
            let real = 0;
            let imag = 0;
            
            for (let n = 0; n < N; n++) {
                const angle = -2 * Math.PI * k * n / N;
                real += polarPoints[n].radius * Math.cos(angle);
                imag += polarPoints[n].radius * Math.sin(angle);
            }
            
            real /= N;
            imag /= N;
            
            const magnitude = Math.sqrt(real * real + imag * imag);
            const phase = Math.atan2(imag, real);
            
            // Only include significant coefficients
            if (magnitude > 0.5) {
                coefficients.push({
                    frequency: k, // Harmonic number
                    magnitude: magnitude,
                    phase: phase
                });
            }
        }
        
        return coefficients;
    }
    
    generateWaveform(coefficients, sampleCount = 1000) {
        const waveform = new Array(sampleCount).fill(0);
        
        for (let i = 0; i < sampleCount; i++) {
            const t = (i / sampleCount) * 2 * Math.PI;
            
            coefficients.forEach(coeff => {
                waveform[i] += coeff.magnitude * Math.sin(coeff.harmonicNumber * t + coeff.phase);
            });
        }
        
        // Normalize waveform
        const maxAmplitude = Math.max(...waveform.map(Math.abs));
        if (maxAmplitude > 0) {
            for (let i = 0; i < sampleCount; i++) {
                waveform[i] /= maxAmplitude;
            }
        }
        
        return waveform;
    }
}

import { ShapeEditor } from './js/editor/ShapeEditor.js';

let editor; // Make editor globally accessible

document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas');
    editor = new ShapeEditor(canvas);
});