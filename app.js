class Vertex {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 6;
        this.clickRadius = 12; // Larger hit area for easier clicking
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
        return Math.sqrt(dx * dx + dy * dy) <= this.clickRadius;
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
    
    insertVertexOnEdge(x, y) {
        if (this.vertices.length < 2) {
            return this.addVertex(x, y);
        }
        
        let closestEdge = null;
        let closestDistance = Infinity;
        let closestPoint = null;
        
        // Find the closest edge to the click point
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex1 = this.vertices[i];
            const vertex2 = this.vertices[(i + 1) % this.vertices.length];
            
            const edgeInfo = this.getClosestPointOnEdge(x, y, vertex1, vertex2);
            if (edgeInfo.distance < closestDistance) {
                closestDistance = edgeInfo.distance;
                closestEdge = i;
                closestPoint = edgeInfo.point;
            }
        }
        
        // Only insert if the click is reasonably close to an edge (within 20 pixels)
        if (closestDistance < 20 && closestEdge !== null) {
            const newVertex = new Vertex(closestPoint.x, closestPoint.y);
            // Insert the new vertex after the first vertex of the closest edge
            this.vertices.splice(closestEdge + 1, 0, newVertex);
            return newVertex;
        }
        
        return null;
    }
    
    getClosestPointOnEdge(px, py, vertex1, vertex2) {
        const x1 = vertex1.x, y1 = vertex1.y;
        const x2 = vertex2.x, y2 = vertex2.y;
        
        // Vector from vertex1 to vertex2
        const dx = x2 - x1;
        const dy = y2 - y1;
        
        // Vector from vertex1 to click point
        const dpx = px - x1;
        const dpy = py - y1;
        
        // Project click point onto the edge line
        const edgeLength = dx * dx + dy * dy;
        if (edgeLength === 0) {
            // Degenerate edge (two vertices at same position)
            return { point: { x: x1, y: y1 }, distance: Math.sqrt(dpx * dpx + dpy * dpy) };
        }
        
        const t = Math.max(0, Math.min(1, (dpx * dx + dpy * dy) / edgeLength));
        
        // Closest point on the edge
        const closestX = x1 + t * dx;
        const closestY = y1 + t * dy;
        
        // Distance from click point to closest point on edge
        const distance = Math.sqrt((px - closestX) * (px - closestX) + (py - closestY) * (py - closestY));
        
        return { point: { x: closestX, y: closestY }, distance };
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
    
    getEdgeAt(x, y, tolerance = 8) {
        if (this.vertices.length < 2) return null;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex1 = this.vertices[i];
            const vertex2 = this.vertices[(i + 1) % this.vertices.length];
            
            const edgeInfo = this.getClosestPointOnEdge(x, y, vertex1, vertex2);
            if (edgeInfo.distance <= tolerance) {
                return {
                    index: i,
                    vertex1: vertex1,
                    vertex2: vertex2,
                    closestPoint: edgeInfo.point,
                    distance: edgeInfo.distance
                };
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
    
    createSquare(centerX, centerY, size) {
        this.clear();
        this.setCenterPoint(centerX, centerY);
        
        const halfSize = size / 2;
        
        // Create square vertices (clockwise from top-right)
        this.addVertex(centerX + halfSize, centerY - halfSize); // Top-right
        this.addVertex(centerX + halfSize, centerY + halfSize); // Bottom-right
        this.addVertex(centerX - halfSize, centerY + halfSize); // Bottom-left
        this.addVertex(centerX - halfSize, centerY - halfSize); // Top-left
        
        this.closed = true;
    }
    
    deselectAll() {
        this.vertices.forEach(vertex => vertex.selected = false);
    }
    
    isPointInside(x, y) {
        if (!this.closed || this.vertices.length < 3) return false;
        
        // Ray casting algorithm to determine if point is inside polygon
        let inside = false;
        let j = this.vertices.length - 1;
        
        for (let i = 0; i < this.vertices.length; j = i++) {
            const xi = this.vertices[i].x;
            const yi = this.vertices[i].y;
            const xj = this.vertices[j].x;
            const yj = this.vertices[j].y;
            
            if (((yi > y) !== (yj > y)) && 
                (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
                inside = !inside;
            }
        }
        
        return inside;
    }
    
    moveShape(deltaX, deltaY) {
        // Move all vertices by the delta amount
        this.vertices.forEach(vertex => {
            vertex.x += deltaX;
            vertex.y += deltaY;
        });
        
        // Center point stays static - don't move it
        // This way moving shapes changes their relationship to the fixed center
    }
    
    rotateShape(angle, rotationCenter) {
        // Rotate all vertices around the specified center point
        const centerX = rotationCenter.x;
        const centerY = rotationCenter.y;
        
        this.vertices.forEach(vertex => {
            // Translate to origin relative to rotation center
            const x = vertex.x - centerX;
            const y = vertex.y - centerY;
            
            // Apply rotation
            const rotatedX = x * Math.cos(angle) - y * Math.sin(angle);
            const rotatedY = x * Math.sin(angle) + y * Math.cos(angle);
            
            // Translate back
            vertex.x = rotatedX + centerX;
            vertex.y = rotatedY + centerY;
        });
    }
    
    scaleShape(scaleFactor, scaleCenter) {
        // Scale all vertices relative to the specified center point
        const centerX = scaleCenter.x;
        const centerY = scaleCenter.y;
        
        this.vertices.forEach(vertex => {
            // Translate to origin relative to scale center
            const x = vertex.x - centerX;
            const y = vertex.y - centerY;
            
            // Apply scaling
            const scaledX = x * scaleFactor;
            const scaledY = y * scaleFactor;
            
            // Translate back
            vertex.x = scaledX + centerX;
            vertex.y = scaledY + centerY;
        });
    }
}

class Layer {
    constructor(id, name = `Layer ${id}`) {
        this.id = id;
        this.name = name;
        this.shape = new Shape();
        this.isSubtractive = true; // Default to subtractive
        this.isVisible = true;
        this.isActive = false;
        this.opacity = 1.0;
        this.frequency = 220; // Base frequency in Hz (A3 note)
        this.pan = 0; // Pan position (-1 = left, 0 = center, 1 = right)
        
        // ADSR Envelope parameters (in seconds)
        this.envelope = {
            attack: 0.1,   // Attack time (0.01 - 2.0 seconds)
            decay: 0.2,    // Decay time (0.01 - 2.0 seconds)
            sustain: 0.7,  // Sustain level (0.0 - 1.0)
            release: 0.5   // Release time (0.01 - 5.0 seconds)
        };
    }
    
    draw(ctx, selectedAngle = null, isDragging = false, isRotating = false, isResizing = false) {
        if (!this.isVisible) {
          console.log("Shape is invisible, skipping draw");
          return;
        }
        
        ctx.save();
        ctx.globalAlpha = this.opacity * (this.isActive ? 1.0 : 0.3);
        
        // Add visual feedback based on interaction mode
        if (isDragging) {
            if (isRotating) {
                ctx.shadowColor = '#ff9800'; // Orange for rotation
                ctx.shadowBlur = 15;
            } else if (isResizing) {
                ctx.shadowColor = '#9c27b0'; // Purple for resizing
                ctx.shadowBlur = 12;
            } else {
                ctx.shadowColor = '#4caf50'; // Green for moving
                ctx.shadowBlur = 10;
            }
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 2;
        }
        
        this.shape.draw(ctx, selectedAngle);
        ctx.restore();
        
        // Draw rotation center indicator when rotating
        if (isRotating && this.shape.centerPoint) {
            this.drawRotationIndicator(ctx);
        }
        
        // Draw layer indicator
        if (this.isActive) {
            this.drawActiveIndicator(ctx);
        }
        
        // Draw subtractive indicator
        if (this.isSubtractive && this.shape.closed) {
            this.drawSubtractiveIndicator(ctx);
        }
    }
    
    drawRotationIndicator(ctx) {
        if (!this.shape.centerPoint) return;
        
        const centerX = this.shape.centerPoint.x;
        const centerY = this.shape.centerPoint.y;
        
        ctx.save();
        ctx.strokeStyle = '#ff9800';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        
        // Draw rotation circles around center
        ctx.beginPath();
        ctx.arc(centerX, centerY, 20, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, 35, 0, Math.PI * 2);
        ctx.stroke();
        
        // Draw rotation arrows
        ctx.setLineDash([]);
        ctx.fillStyle = '#ff9800';
        
        // Small arrow indicators
        const arrowSize = 6;
        for (let i = 0; i < 4; i++) {
            const angle = (i * Math.PI) / 2 + Math.PI / 4;
            const radius = 27;
            const x = centerX + Math.cos(angle) * radius;
            const y = centerY + Math.sin(angle) * radius;
            
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle + Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(-arrowSize/2, -arrowSize);
            ctx.lineTo(arrowSize/2, -arrowSize);
            ctx.lineTo(0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        
        ctx.restore();
    }
    
    drawActiveIndicator(ctx) {
        // Draw a small indicator in the corner to show active layer
        ctx.save();
        ctx.fillStyle = '#4caf50';
        ctx.font = '12px Arial';
        ctx.fillText(`Active: ${this.name}`, 10, 25);
        ctx.restore();
    }
    
    drawSubtractiveIndicator(ctx) {
        if (!this.shape.centerPoint || this.shape.vertices.length < 3) return;
        
        // Draw a minus sign near the center to indicate subtraction
        const centerX = this.shape.centerPoint.x;
        const centerY = this.shape.centerPoint.y;
        
        ctx.save();
        ctx.strokeStyle = '#ff4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centerX - 8, centerY);
        ctx.lineTo(centerX + 8, centerY);
        ctx.stroke();
        ctx.restore();
    }
    
    clear() {
        this.shape.clear();
    }
    
    createCircle(centerX, centerY, radius) {
        this.shape.createCircle(centerX, centerY, radius);
    }
    
    createSquare(centerX, centerY, size) {
        this.shape.createSquare(centerX, centerY, size);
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
        
        // New approach: Trace the shape at constant angular velocity and project the distance
        const coefficients = [];
        const numSamples = 1024; // Higher resolution for better accuracy
        const waveform = [];
        
        // Step 1: Create a high-resolution waveform by tracing the shape
        for (let i = 0; i < numSamples; i++) {
            const angle = (2 * Math.PI * i) / numSamples;
            const distance = this.getDistanceToShapeAtAngle(vertices, centerPoint, angle);
            waveform.push(distance);
        }
        
        // Step 2: Perform Fourier analysis on the waveform
        for (let k = 0; k < Math.min(this.maxHarmonics, Math.floor(numSamples / 2)); k++) {
            let realPart = 0;
            let imagPart = 0;
            
            for (let n = 0; n < numSamples; n++) {
                const angle = (2 * Math.PI * k * n) / numSamples;
                realPart += waveform[n] * Math.cos(angle);
                imagPart -= waveform[n] * Math.sin(angle);
            }
            
            realPart /= numSamples;
            imagPart /= numSamples;
            
            // For k=0 (DC component), we only want the real part
            if (k === 0) {
                imagPart = 0;
            }
            
            const magnitude = Math.sqrt(realPart * realPart + imagPart * imagPart);
            const phase = Math.atan2(imagPart, realPart);
            
            if (magnitude > 0.001) {
                coefficients.push({
                    frequency: k === 0 ? 1 : k, // Harmonic number (1 = fundamental)
                    magnitude: magnitude / 100, // Normalize
                    phase: phase
                });
            }
        }
        
        return coefficients;
    }
    
    getDistanceToShapeAtAngle(vertices, centerPoint, angle) {
        // Cast a ray from the center at the given angle and find where it intersects the shape
        const rayDirection = { x: Math.cos(angle), y: Math.sin(angle) };
        const rayStart = { x: centerPoint.x, y: centerPoint.y };
        
        let closestDistance = 0;
        let foundIntersection = false;
        
        // Check intersection with each edge of the polygon
        for (let i = 0; i < vertices.length; i++) {
            const vertex1 = vertices[i];
            const vertex2 = vertices[(i + 1) % vertices.length];
            
            const intersection = this.rayLineIntersection(
                rayStart, rayDirection,
                { x: vertex1.x, y: vertex1.y }, { x: vertex2.x, y: vertex2.y }
            );
            
            if (intersection && intersection.distance > 0) {
                if (!foundIntersection || intersection.distance < closestDistance) {
                    closestDistance = intersection.distance;
                    foundIntersection = true;
                }
            }
        }
        
        // If no intersection found (shouldn't happen with closed shapes), return a default
        return foundIntersection ? closestDistance : 100;
    }
    
    rayLineIntersection(rayStart, rayDirection, lineStart, lineEnd) {
        // Ray-line intersection using parametric equations
        const dx = lineEnd.x - lineStart.x;
        const dy = lineEnd.y - lineStart.y;
        const det = rayDirection.x * dy - rayDirection.y * dx;
        
        if (Math.abs(det) < 1e-10) {
            return null; // Ray and line are parallel
        }
        
        const u = ((lineStart.x - rayStart.x) * dy - (lineStart.y - rayStart.y) * dx) / det;
        const v = ((lineStart.x - rayStart.x) * rayDirection.y - (lineStart.y - rayStart.y) * rayDirection.x) / det;
        
        if (u >= 0 && v >= 0 && v <= 1) {
            // Intersection point is at rayStart + u * rayDirection
            const intersectionX = rayStart.x + u * rayDirection.x;
            const intersectionY = rayStart.y + u * rayDirection.y;
            const distance = Math.sqrt(
                (intersectionX - rayStart.x) * (intersectionX - rayStart.x) +
                (intersectionY - rayStart.y) * (intersectionY - rayStart.y)
            );
            return { distance, x: intersectionX, y: intersectionY };
        }
        
        return null; // No intersection within the line segment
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
                
                // Create stereo panning
                const channelSplitter = this.audioContext.createChannelSplitter(2);
                const channelMerger = this.audioContext.createChannelMerger(2);
                const leftGain = this.audioContext.createGain();
                const rightGain = this.audioContext.createGain();
                
                oscillator.frequency.value = coeff.frequency; // Use frequency directly in Hz
                oscillator.type = 'sine';
                
                // Use magnitude as amplitude, with some scaling
                const baseGain = Math.min(Math.abs(coeff.magnitude) * 0.3, 0.2);
                
                // Apply envelope if available
                if (coeff.envelope) {
                    this.applyEnvelope(gainNode, coeff.envelope, baseGain);
                } else {
                    gainNode.gain.value = baseGain;
                }
                
                // Calculate left/right gain based on pan (-1 = left, 0 = center, 1 = right)
                const panValue = coeff.pan || 0;
                const leftAmount = (1 - panValue) * 0.5;
                const rightAmount = (1 + panValue) * 0.5;
                
                leftGain.gain.value = leftAmount;
                rightGain.gain.value = rightAmount;
                
                console.log(`Synthesis Pan ${panValue}: Left=${leftAmount.toFixed(2)}, Right=${rightAmount.toFixed(2)} for ${coeff.frequency}Hz`);
                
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
                this.gainNodes.push(gainNode);
            }
        });
        
        this.isPlaying = true;
    }
    
    applyEnvelope(gainNode, envelope, targetGain) {
        const now = this.audioContext.currentTime;
        const { attack, decay, sustain, release } = envelope;
        
        // Start at 0 gain
        gainNode.gain.setValueAtTime(0, now);
        
        // Attack phase: ramp up to full gain
        gainNode.gain.linearRampToValueAtTime(targetGain, now + attack);
        
        // Decay phase: ramp down to sustain level
        const sustainGain = targetGain * sustain;
        gainNode.gain.linearRampToValueAtTime(sustainGain, now + attack + decay);
        
        // Sustain phase is maintained until release
        // Note: In a full implementation, we'd trigger release on note off
        // For now, we'll sustain for a reasonable duration then release
        const sustainDuration = 2.0; // 2 seconds sustain
        gainNode.gain.setValueAtTime(sustainGain, now + attack + decay + sustainDuration);
        
        // Release phase: ramp down to 0
        gainNode.gain.linearRampToValueAtTime(0, now + attack + decay + sustainDuration + release);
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
                // For waveform preview, use the original harmonic number to show one cycle
                const harmonicNumber = coeff.harmonicNumber || 1;
                
                // Add each harmonic: amplitude * sin(harmonic * t + phase)
                sample += coeff.magnitude * Math.sin(harmonicNumber * t + coeff.phase);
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
        this.layers = [];
        this.activeLayerIndex = 0;
        this.nextLayerId = 1;
        this.draggedVertex = null;
        this.selectedVertex = null;
        this.draggedShape = null; // Track if we're dragging a whole shape
        this.draggedEdge = null; // Track if we're dragging an edge
        this.lastMousePos = null; // Track mouse position for shape dragging
        this.isRotating = false; // Track if we're in rotation mode
        this.rotationCenter = null; // Center point for rotation
        this.isResizing = false; // Track if we're in resize mode
        this.initialDistance = null; // Initial distance from center for scaling
        this.synthesizer = new AudioSynthesizer();
        this.spectrumCanvas = document.getElementById('spectrumCanvas');
        this.spectrumCtx = this.spectrumCanvas.getContext('2d');
        this.waveformCanvas = document.getElementById('waveformCanvas');
        this.waveformCtx = this.waveformCanvas.getContext('2d');
        this.animationId = null;
        this.currentCoefficients = [];
        this.selectedAngle = null; // Angle selected from waveform click
        this.isDraggingWaveform = false; // Track waveform drag state
        this.activeNotes = new Map(); // Track currently playing notes
        this.keyToNoteMap = this.createKeyToNoteMapping();
        this.currentEditingLayerIndex = null; // Track which layer is being edited in modal
        
        this.setupEventListeners();
        this.setupUI();
        this.createInitialLayer();
        this.draw();
        this.startSpectrumAnimation();
    }
    
    setupEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        
        this.waveformCanvas.addEventListener('mousedown', (e) => this.handleWaveformMouseDown(e));
        this.waveformCanvas.addEventListener('mousemove', (e) => this.handleWaveformMouseMove(e));
        this.waveformCanvas.addEventListener('mouseup', (e) => this.handleWaveformMouseUp(e));
        this.waveformCanvas.addEventListener('mouseleave', (e) => this.handleWaveformMouseLeave(e));
        
        // Piano keyboard event listeners
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
        
        // Visual piano key event listeners
        this.setupPianoKeyListeners();
    }
    
    setupUI() {
        document.getElementById('clearBtn').addEventListener('click', () => {
            const activeLayer = this.getActiveLayer();
            if (activeLayer) {
                activeLayer.clear();
                this.selectedVertex = null;
                this.selectedAngle = null;
                this.synthesizer.stopSynthesis();
                this.updatePlayButton();
                this.updateAudio();
                this.updateUI();
                this.draw();
            }
        });
        
        document.getElementById('resetBtn').addEventListener('click', () => {
            const activeLayer = this.getActiveLayer();
            if (activeLayer) {
                this.selectedVertex = null;
                this.selectedAngle = null;
                const centerX = this.canvas.width / 2;
                const centerY = this.canvas.height / 2;
                const radius = 100;
                activeLayer.clear();
                activeLayer.createCircle(centerX, centerY, radius);
                this.updateAudio();
                this.updateUI();
                this.draw();
            }
        });
        
        document.getElementById('closeShapeBtn').addEventListener('click', () => {
            const activeLayer = this.getActiveLayer();
            if (activeLayer) {
                activeLayer.shape.close();
                this.updateAudio();
                this.draw();
            }
        });
        
        document.getElementById('deleteVertexBtn').addEventListener('click', () => {
            this.deleteVertex();
        });
        
        document.getElementById('addLayerBtn').addEventListener('click', () => {
            this.addNewLayer();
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
        
    }
    
    deleteVertex() {
      const activeLayer = this.getActiveLayer();
      if (this.selectedVertex && activeLayer) {
          activeLayer.shape.removeVertex(this.selectedVertex);
          this.selectedVertex = null;
          this.updateAudio();
          this.updateUI();
          this.draw();
      }
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }
    
    handleMouseDown(e) {
        const pos = this.getMousePos(e);
        const activeLayer = this.getActiveLayer();
        if (!activeLayer) return;
        
        const vertex = activeLayer.shape.getVertexAt(pos.x, pos.y);
        const edge = !vertex ? activeLayer.shape.getEdgeAt(pos.x, pos.y) : null; // Only check edge if not on vertex
        const isCtrlPressed = e.ctrlKey || e.metaKey; // Support both Ctrl and Cmd
        const isShiftPressed = e.shiftKey;
        const isAltPressed = e.altKey;
        
        if (vertex) {
            // Clicking on a vertex - start vertex dragging
            activeLayer.shape.deselectAll();
            vertex.selected = true;
            vertex.dragging = true;
            this.draggedVertex = vertex;
            this.selectedVertex = vertex;
            this.draggedShape = null;
            this.draggedEdge = null;
            this.isRotating = false;
            this.isResizing = false;
        } else if (edge && !isAltPressed) {
            // Clicking on an edge - start edge dragging
            activeLayer.shape.deselectAll();
            this.selectedVertex = null;
            this.draggedVertex = null;
            this.draggedShape = null;
            this.draggedEdge = edge;
            this.lastMousePos = pos;
            this.isRotating = false;
            this.isResizing = false;
            console.log(`Started dragging edge ${edge.index}`);
        } else if (activeLayer.shape.isPointInside(pos.x, pos.y)) {
            // Clicking inside the shape
            activeLayer.shape.deselectAll();
            this.selectedVertex = null;
            this.draggedVertex = null;
            this.draggedShape = activeLayer;
            this.lastMousePos = pos;
            
            if (isCtrlPressed) {
                // Control + drag = rotation mode
                this.isRotating = true;
                this.isResizing = false;
                this.rotationCenter = activeLayer.shape.centerPoint;
            } else if (isShiftPressed) {
                // Shift + drag = resize mode
                this.isResizing = true;
                this.isRotating = false;
                this.rotationCenter = activeLayer.shape.centerPoint;
                // Calculate initial distance from center
                if (this.rotationCenter) {
                    const dx = pos.x - this.rotationCenter.x;
                    const dy = pos.y - this.rotationCenter.y;
                    this.initialDistance = Math.sqrt(dx * dx + dy * dy);
                }
            } else {
                // Normal drag = move mode
                this.isRotating = false;
                this.isResizing = false;
            }
        } else {
            // Clicking outside - add vertex, insert vertex, or deselect
            activeLayer.shape.deselectAll();
            this.selectedVertex = null;
            this.draggedVertex = null;
            this.draggedShape = null;
            this.isRotating = false;
            
            if (isAltPressed && activeLayer.shape.closed) {
                // Alt + click on a closed shape - insert vertex on nearest edge
                const newVertex = activeLayer.shape.insertVertexOnEdge(pos.x, pos.y);
                if (newVertex) {
                    newVertex.selected = true;
                    this.selectedVertex = newVertex;
                    this.updateAudio();
                    console.log('Inserted new vertex on edge');
                }
            } else if (!activeLayer.shape.closed) {
                // Normal click on open shape - add vertex to end
                const newVertex = activeLayer.shape.addVertex(pos.x, pos.y);
                this.updateAudio();
                console.log('Added vertex to open shape');
            }
        }
        
        this.updateUI();
        this.draw();
    }
    
    handleMouseMove(e) {
        const pos = this.getMousePos(e);
        const isCtrlPressed = e.ctrlKey || e.metaKey;
        const isShiftPressed = e.shiftKey;
        
        if (this.draggedVertex) {
            // Dragging a vertex
            this.canvas.style.cursor = 'grabbing';
            this.draggedVertex.moveTo(pos.x, pos.y);
            this.updateAudio();
            this.draw();
        } else if (this.draggedEdge && this.lastMousePos) {
            // Dragging an edge - move both vertices that define the edge
            this.canvas.style.cursor = 'grabbing';
            const deltaX = pos.x - this.lastMousePos.x;
            const deltaY = pos.y - this.lastMousePos.y;
            
            // Move both vertices of the edge
            this.draggedEdge.vertex1.x += deltaX;
            this.draggedEdge.vertex1.y += deltaY;
            this.draggedEdge.vertex2.x += deltaX;
            this.draggedEdge.vertex2.y += deltaY;
            
            this.lastMousePos = pos;
            this.updateAudio();
            this.draw();
        } else if (this.draggedShape && this.lastMousePos) {
            if (this.isRotating && this.rotationCenter) {
                // Rotating the shape
                this.canvas.style.cursor = 'grabbing';
                
                // Calculate rotation angle based on mouse movement
                const centerX = this.rotationCenter.x;
                const centerY = this.rotationCenter.y;
                
                // Calculate angles from center to old and new mouse positions
                const oldAngle = Math.atan2(this.lastMousePos.y - centerY, this.lastMousePos.x - centerX);
                const newAngle = Math.atan2(pos.y - centerY, pos.x - centerX);
                
                // Calculate rotation delta
                let rotationDelta = newAngle - oldAngle;
                
                // Normalize angle to avoid large jumps
                if (rotationDelta > Math.PI) rotationDelta -= 2 * Math.PI;
                if (rotationDelta < -Math.PI) rotationDelta += 2 * Math.PI;
                
                // Apply rotation
                this.draggedShape.shape.rotateShape(rotationDelta, this.rotationCenter);
                this.lastMousePos = pos;
                this.updateAudio();
                this.draw();
            } else if (this.isResizing && this.rotationCenter && this.initialDistance) {
                // Resizing the shape
                this.canvas.style.cursor = 'nw-resize';
                
                // Calculate current distance from center
                const centerX = this.rotationCenter.x;
                const centerY = this.rotationCenter.y;
                const dx = pos.x - centerX;
                const dy = pos.y - centerY;
                const currentDistance = Math.sqrt(dx * dx + dy * dy);
                
                // Calculate scale factor (with minimum to prevent inversion)
                const scaleFactor = Math.max(0.1, currentDistance / this.initialDistance);
                
                // Apply scaling relative to the last frame
                const lastDx = this.lastMousePos.x - centerX;
                const lastDy = this.lastMousePos.y - centerY;
                const lastDistance = Math.sqrt(lastDx * lastDx + lastDy * lastDy);
                const deltaScale = currentDistance / lastDistance;
                
                this.draggedShape.shape.scaleShape(deltaScale, this.rotationCenter);
                this.lastMousePos = pos;
                this.updateAudio();
                this.draw();
            } else {
                // Moving the shape
                this.canvas.style.cursor = 'grabbing';
                const deltaX = pos.x - this.lastMousePos.x;
                const deltaY = pos.y - this.lastMousePos.y;
                
                this.draggedShape.shape.moveShape(deltaX, deltaY);
                this.lastMousePos = pos;
                this.updateAudio();
                this.draw();
            }
        } else {
            // Update cursor based on hover state
            const activeLayer = this.getActiveLayer();
            if (activeLayer) {
                const vertex = activeLayer.shape.getVertexAt(pos.x, pos.y);
                const edge = !vertex ? activeLayer.shape.getEdgeAt(pos.x, pos.y) : null;
                const isCtrlPressed = e.ctrlKey || e.metaKey;
                const isShiftPressed = e.shiftKey;
                const isAltPressed = e.altKey;
                
                if (vertex) {
                    this.canvas.style.cursor = 'grab';
                } else if (edge && !isAltPressed) {
                    // Hovering over an edge - show edge drag cursor
                    this.canvas.style.cursor = 'move';
                } else if (isAltPressed && activeLayer.shape.closed) {
                    // Alt key pressed - show vertex insertion cursor
                    this.canvas.style.cursor = 'copy';
                } else if (activeLayer.shape.isPointInside(pos.x, pos.y)) {
                    // Show different cursor for different interaction modes
                    if (isCtrlPressed) {
                        this.canvas.style.cursor = 'alias'; // Rotation
                    } else if (isShiftPressed) {
                        this.canvas.style.cursor = 'nw-resize'; // Resize
                    } else {
                        this.canvas.style.cursor = 'move'; // Move
                    }
                } else {
                    this.canvas.style.cursor = 'crosshair';
                }
            }
        }
    }
    
    handleMouseUp(e) {
        if (this.draggedVertex) {
            this.draggedVertex.dragging = false;
            this.draggedVertex = null;
        }
        
        if (this.draggedShape) {
            this.draggedShape = null;
            this.lastMousePos = null;
            this.isRotating = false;
            this.isResizing = false;
            this.rotationCenter = null;
            this.initialDistance = null;
        }
        
        if (this.draggedEdge) {
            this.draggedEdge = null;
            this.lastMousePos = null;
        }
        
        // Reset cursor
        this.canvas.style.cursor = 'crosshair';
    }
    
    handleWaveformMouseDown(e) {
        this.isDraggingWaveform = true;
        this.updateWaveformIndicator(e);
    }
    
    handleWaveformMouseMove(e) {
        if (this.isDraggingWaveform) {
            this.updateWaveformIndicator(e);
        }
    }
    
    handleWaveformMouseUp(e) {
        this.isDraggingWaveform = false;
    }
    
    handleWaveformMouseLeave(e) {
        this.isDraggingWaveform = false;
    }
    
    updateWaveformIndicator(e) {
        const rect = this.waveformCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const width = this.waveformCanvas.width;
        
        // Clamp x to canvas bounds
        const clampedX = Math.max(0, Math.min(x, width));
        
        // Convert X position to angle (0 to 2π)
        const normalizedX = clampedX / width;
        this.selectedAngle = normalizedX * 2 * Math.PI;
        
        this.draw(); // Redraw to show the indicator
    }
    
    updateUI() {
        const activeLayer = this.getActiveLayer();
        const vertexCount = activeLayer ? activeLayer.shape.vertices.length : 0;
        document.getElementById('vertexCount').textContent = `Vertices: ${vertexCount}`;
        document.getElementById('deleteVertexBtn').disabled = !this.selectedVertex;
        
        // Update layer list if it exists
        this.updateLayerList();
    }
    
    updateLayerList() {
        const layerList = document.getElementById('layerList');
        if (!layerList) return;
        
        layerList.innerHTML = '';
        this.layers.forEach((layer, index) => {
            const layerDiv = document.createElement('div');
            layerDiv.className = `layer-item ${layer.isActive ? 'active' : ''}`;
            const modeClass = layer.isSubtractive ? 'subtractive' : 'additive';
            const modeSymbol = layer.isSubtractive ? '-' : '+';
            const toggleText = layer.isSubtractive ? 'Make +' : 'Make -';
            const toggleClass = layer.isSubtractive ? 'additive' : 'subtractive';
            
            // Make the entire layer clickable to select it
            layerDiv.addEventListener('click', (e) => {
                // Don't trigger layer selection if clicking on controls, mode badge, or edit button
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || 
                    e.target.classList.contains('layer-mode-badge') ||
                    e.target.classList.contains('envelope-edit-btn')) {
                    return;
                }
                this.setActiveLayer(index);
            });
            
            layerDiv.innerHTML = `
                <div class="layer-header">
                    <div class="layer-info">
                        <div class="layer-mode-badge ${modeClass}" onclick="editor.toggleLayerMode(${index})" title="Click to toggle additive/subtractive mode" style="cursor: pointer;">${modeSymbol}</div>
                        <span>${layer.name}${layer.isActive ? ' ✓' : ''}</span>
                    </div>
                    <div class="layer-controls-group">
                        <div class="layer-frequency">
                            <label style="font-size: 12px; color: #6c757d; margin-bottom: 4px; display: block;">Frequency</label>
                            <input type="number" 
                                   value="${layer.frequency}" 
                                   min="20" 
                                   max="2000" 
                                   step="1" 
                                   onchange="editor.updateLayerFrequency(${index}, this.value)"
                                   onblur="editor.validateLayerFrequency(${index}, this)"
                                   style="width: 80px; padding: 4px 6px; border: 1px solid #ddd; border-radius: 4px; font-size: 12px;">
                            <span style="font-size: 10px; color: #6c757d;">Hz</span>
                        </div>
                        <div class="layer-pan">
                            <label style="font-size: 12px; color: #6c757d; margin-bottom: 4px; display: block;">Pan</label>
                            <input type="number" 
                                   value="${layer.pan}" 
                                   min="-1" 
                                   max="1" 
                                   step="0.1" 
                                   id="pan-input-${index}"
                                   onchange="editor.updateLayerPan(${index}, this.value)"
                                   onblur="editor.validateLayerPan(${index}, this)"
                                   style="width: 60px; padding: 4px 6px; border: 1px solid #ddd; border-radius: 4px; font-size: 12px; text-align: center;">
                            <span style="font-size: 10px; color: #6c757d; display: block; text-align: center; margin-top: 2px;">
                                L ← → R
                            </span>
                        </div>
                    </div>
                </div>
                <div class="layer-actions" style="display: flex; justify-content: center; gap: 8px; padding-top: 8px; border-top: 1px solid #dee2e6; margin-top: 8px;">
                    <button class="secondary" onclick="editor.duplicateLayer(${index})" title="Duplicate layer">📋</button>
                    ${this.layers.length > 1 ? `<button class="danger" onclick="editor.deleteLayer(${index})" title="Delete layer">🗑️</button>` : ''}
                </div>
                <div class="layer-envelope">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                        <label style="font-size: 11px; color: #6c757d; font-weight: bold; margin: 0;">ADSR Envelope</label>
                        <button class="envelope-edit-btn" onclick="editor.openEnvelopeModal(${index})" title="Edit envelope parameters" style="padding: 2px 6px; font-size: 10px; border-radius: 3px; background: #007bff; color: white; border: none; cursor: pointer;">Edit</button>
                    </div>
                    <canvas class="envelope-canvas" 
                            width="280" 
                            height="80" 
                            data-layer-index="${index}"
                            style="border: 1px solid #ddd; border-radius: 4px; cursor: pointer; background: #fff;">
                    </canvas>
                    <div class="envelope-values">
                        <span>A: ${layer.envelope.attack.toFixed(2)}s</span>
                        <span>D: ${layer.envelope.decay.toFixed(2)}s</span>
                        <span>S: ${(layer.envelope.sustain * 100).toFixed(0)}%</span>
                        <span>R: ${layer.envelope.release.toFixed(2)}s</span>
                    </div>
                </div>
            `;
            layerList.appendChild(layerDiv);
            
            // Set up envelope canvas after adding to DOM
            setTimeout(() => {
                this.setupEnvelopeCanvas(index);
            }, 0);
        });
        
        // Show empty state if no layers
        if (this.layers.length === 0) {
            layerList.innerHTML = '<div style="text-align: center; color: #6c757d; padding: 20px;">No layers yet. Click "Add New Layer" to get started!</div>';
        }
    }
    
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw all layers
        this.layers.forEach(layer => {
            const isDragging = this.draggedShape === layer;
            const isRotating = isDragging && this.isRotating;
            const isResizing = isDragging && this.isResizing;
            layer.draw(this.ctx, this.selectedAngle, isDragging, isRotating, isResizing);
        });
    }
    
    createInitialLayer() {
        const layer = new Layer(this.nextLayerId++, "Layer 1");
        layer.isActive = true;
        layer.isSubtractive = false; // First layer is additive
        this.layers.push(layer);
        
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const radius = 100;
        layer.createCircle(centerX, centerY, radius);
        this.updateWaveformPreview();
        this.updateUI();
    }
    
    getActiveLayer() {
        return this.layers[this.activeLayerIndex];
    }
    
    addNewLayer() {
        // Deactivate all layers
        this.layers.forEach(layer => layer.isActive = false);
        
        const layer = new Layer(this.nextLayerId++);
        layer.isActive = true;
        layer.isVisible = true; // Explicitly ensure visibility
        this.layers.push(layer);
        this.activeLayerIndex = this.layers.length - 1;
        
        // Create a default square for the new layer
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const size = 120; // Size of the square to make it visually distinct
        layer.createSquare(centerX, centerY, size);
        
        this.selectedVertex = null;
        this.selectedAngle = null;
        this.updateAudio(); // Update audio since we now have a new shape
        this.updateUI();
        this.draw();
    }
    
    setActiveLayer(index) {
        if (index >= 0 && index < this.layers.length) {
            // Deactivate all layers
            this.layers.forEach(layer => layer.isActive = false);
            
            // Activate selected layer
            this.activeLayerIndex = index;
            this.layers[index].isActive = true;
            
            this.selectedVertex = null;
            this.selectedAngle = null;
            this.updateUI();
            this.draw();
        }
    }
    
    cycleToNextLayer() {
        if (this.layers.length <= 1) return; // No cycling needed with 0 or 1 layer
        
        const nextIndex = (this.activeLayerIndex + 1) % this.layers.length;
        this.setActiveLayer(nextIndex);
        console.log(`Cycled to next layer: ${nextIndex + 1}/${this.layers.length}`);
    }
    
    cycleToPreviousLayer() {
        if (this.layers.length <= 1) return; // No cycling needed with 0 or 1 layer
        
        const prevIndex = (this.activeLayerIndex - 1 + this.layers.length) % this.layers.length;
        this.setActiveLayer(prevIndex);
        console.log(`Cycled to previous layer: ${prevIndex + 1}/${this.layers.length}`);
    }
    
    toggleLayerMode(index) {
        if (index >= 0 && index < this.layers.length) {
            this.layers[index].isSubtractive = !this.layers[index].isSubtractive;
            this.updateAudio();
            this.updateUI();
            this.draw();
        }
    }
    
    deleteLayer(index) {
        if (this.layers.length <= 1) return; // Keep at least one layer
        
        this.layers.splice(index, 1);
        
        // Adjust active layer index if necessary
        if (index <= this.activeLayerIndex) {
            this.activeLayerIndex = Math.max(0, this.activeLayerIndex - 1);
        }
        
        if (this.layers.length > 0) {
            // Make sure we have an active layer
            this.layers.forEach(layer => layer.isActive = false);
            this.layers[this.activeLayerIndex].isActive = true;
        }
        
        this.selectedVertex = null;
        this.selectedAngle = null;
        this.updateAudio();
        this.updateUI();
        this.draw();
    }
    
    duplicateLayer(index) {
        if (index < 0 || index >= this.layers.length) return;
        
        const originalLayer = this.layers[index];
        
        // Create a new layer with a unique ID
        const duplicatedLayer = new Layer(this.nextLayerId++, `${originalLayer.name} Copy`);
        
        // Copy all properties from the original layer
        duplicatedLayer.isSubtractive = originalLayer.isSubtractive;
        duplicatedLayer.isVisible = originalLayer.isVisible;
        duplicatedLayer.opacity = originalLayer.opacity;
        duplicatedLayer.frequency = originalLayer.frequency;
        duplicatedLayer.pan = originalLayer.pan;
        
        // Deep copy the envelope
        duplicatedLayer.envelope = {
            attack: originalLayer.envelope.attack,
            decay: originalLayer.envelope.decay,
            sustain: originalLayer.envelope.sustain,
            release: originalLayer.envelope.release
        };
        
        // Deep copy the shape vertices
        duplicatedLayer.shape.vertices = originalLayer.shape.vertices.map(vertex => {
            const newVertex = new Vertex(vertex.x, vertex.y);
            newVertex.selected = false;
            newVertex.dragging = false;
            return newVertex;
        });
        duplicatedLayer.shape.closed = originalLayer.shape.closed;
        duplicatedLayer.shape.centerPoint = originalLayer.shape.centerPoint ? 
            new CenterPoint(originalLayer.shape.centerPoint.x, originalLayer.shape.centerPoint.y) : null;
        
        // Deactivate all layers and activate the new one
        this.layers.forEach(layer => layer.isActive = false);
        duplicatedLayer.isActive = true;
        
        // Insert the duplicated layer right after the original
        this.layers.splice(index + 1, 0, duplicatedLayer);
        this.activeLayerIndex = index + 1;
        
        this.selectedVertex = null;
        this.selectedAngle = null;
        this.updateAudio();
        this.updateUI();
        this.draw();
    }
    
    deleteActiveLayer() {
        this.deleteLayer(this.activeLayerIndex);
    }
    
    updateLayerFrequency(index, value) {
        if (index >= 0 && index < this.layers.length) {
            const frequency = parseFloat(value);
            if (!isNaN(frequency) && frequency >= 20 && frequency <= 2000) {
                this.layers[index].frequency = frequency;
                this.updateAudio();
            }
        }
    }
    
    updateLayerPan(index, value) {
        if (index >= 0 && index < this.layers.length) {
            const pan = parseFloat(value);
            if (!isNaN(pan) && pan >= -1 && pan <= 1) {
                console.log(`Updating layer ${index} pan to ${pan}`);
                this.layers[index].pan = pan;
                this.updateLayerList(); // Update UI to show pan indicator
                this.updateAudio();
            }
        }
    }
    
    validateLayerPan(index, inputElement) {
        if (index >= 0 && index < this.layers.length) {
            const value = parseFloat(inputElement.value);
            const layer = this.layers[index];
            
            if (isNaN(value) || value < -1 || value > 1) {
                // Invalid value - show error and reset to current valid value
                inputElement.classList.add('error');
                inputElement.value = layer.pan;
                
                // Remove error styling after a delay
                setTimeout(() => {
                    inputElement.classList.remove('error');
                }, 2000);
            } else {
                // Valid value - update layer
                inputElement.classList.remove('error');
                layer.pan = value;
                this.updateAudio();
            }
        }
    }
    
    validateLayerFrequency(index, inputElement) {
        if (index >= 0 && index < this.layers.length) {
            const value = parseFloat(inputElement.value);
            const layer = this.layers[index];
            
            if (isNaN(value) || value < 20 || value > 2000) {
                // Invalid value - show error and reset to current valid value
                inputElement.classList.add('error');
                inputElement.value = layer.frequency;
                
                // Remove error styling after a delay
                setTimeout(() => {
                    inputElement.classList.remove('error');
                }, 2000);
            } else {
                // Valid value - update layer
                inputElement.classList.remove('error');
                layer.frequency = value;
                this.updateAudio();
            }
        }
    }
    
    updateLayerEnvelope(index, param, value) {
        if (index >= 0 && index < this.layers.length) {
            const layer = this.layers[index];
            const numValue = parseFloat(value);
            
            if (!isNaN(numValue)) {
                layer.envelope[param] = numValue;
                
                // Update the display value
                this.updateLayerList();
                
                // Update audio with new envelope
                this.updateAudio();
            }
        }
    }
    
    setupEnvelopeCanvas(layerIndex) {
        const canvas = document.querySelector(`canvas[data-layer-index="${layerIndex}"]`);
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        const layer = this.layers[layerIndex];
        
        // Draw initial envelope
        this.drawEnvelope(ctx, layer.envelope);
        
        // Set up mouse interaction
        let isDragging = false;
        let dragPhase = null; // 'attack', 'decay', 'sustain', 'release'
        
        canvas.addEventListener('mousedown', (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            // Determine which phase is being dragged
            dragPhase = this.getEnvelopePhase(x, y, canvas.width, canvas.height, layer.envelope);
            if (dragPhase) {
                isDragging = true;
                this.updateEnvelopeFromMouse(layerIndex, dragPhase, x, y, canvas.width, canvas.height);
            }
        });
        
        canvas.addEventListener('mousemove', (e) => {
            if (!isDragging || !dragPhase) return;
            
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            this.updateEnvelopeFromMouse(layerIndex, dragPhase, x, y, canvas.width, canvas.height);
        });
        
        canvas.addEventListener('mouseup', () => {
            isDragging = false;
            dragPhase = null;
        });
        
        canvas.addEventListener('mouseleave', () => {
            isDragging = false;
            dragPhase = null;
        });
    }
    
    drawEnvelope(ctx, envelope) {
        const width = ctx.canvas.width;
        const height = ctx.canvas.height;
        const padding = 10;
        const drawWidth = width - padding * 2;
        const drawHeight = height - padding * 2;
        
        // Clear canvas
        ctx.clearRect(0, 0, width, height);
        
        // Draw background grid
        ctx.strokeStyle = '#f0f0f0';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            const y = padding + (drawHeight / 4) * i;
            ctx.beginPath();
            ctx.moveTo(padding, y);
            ctx.lineTo(width - padding, y);
            ctx.stroke();
        }
        
        // Calculate time segments
        const totalTime = envelope.attack + envelope.decay + 1.0 + envelope.release; // 1.0s sustain for display
        const attackX = padding + (envelope.attack / totalTime) * drawWidth;
        const decayX = padding + ((envelope.attack + envelope.decay) / totalTime) * drawWidth;
        const sustainX = padding + ((envelope.attack + envelope.decay + 1.0) / totalTime) * drawWidth;
        const releaseX = width - padding;
        
        // Calculate Y positions
        const startY = height - padding;
        const peakY = padding;
        const sustainY = padding + (1 - envelope.sustain) * drawHeight;
        const endY = height - padding;
        
        // Draw envelope curve
        ctx.strokeStyle = '#007bff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        
        // Attack phase
        ctx.moveTo(padding, startY);
        ctx.lineTo(attackX, peakY);
        
        // Decay phase
        ctx.lineTo(decayX, sustainY);
        
        // Sustain phase
        ctx.lineTo(sustainX, sustainY);
        
        // Release phase
        ctx.lineTo(releaseX, endY);
        
        ctx.stroke();
        
        // Draw control points
        ctx.fillStyle = '#007bff';
        const pointRadius = 4;
        
        // Attack point
        ctx.beginPath();
        ctx.arc(attackX, peakY, pointRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Decay point (end of decay/start of sustain)
        ctx.beginPath();
        ctx.arc(decayX, sustainY, pointRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Sustain level point
        ctx.beginPath();
        ctx.arc(sustainX, sustainY, pointRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Release point
        ctx.beginPath();
        ctx.arc(releaseX, endY, pointRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw phase labels
        ctx.fillStyle = '#666';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('A', attackX, height - 2);
        ctx.fillText('D', decayX, height - 2);
        ctx.fillText('S', sustainX, height - 2);
        ctx.fillText('R', releaseX, height - 2);
    }
    
    getEnvelopePhase(mouseX, mouseY, canvasWidth, canvasHeight, envelope) {
        const padding = 10;
        const drawWidth = canvasWidth - padding * 2;
        const totalTime = envelope.attack + envelope.decay + 1.0 + envelope.release;
        
        const attackX = padding + (envelope.attack / totalTime) * drawWidth;
        const decayX = padding + ((envelope.attack + envelope.decay) / totalTime) * drawWidth;
        const sustainX = padding + ((envelope.attack + envelope.decay + 1.0) / totalTime) * drawWidth;
        
        const threshold = 15; // Pixel threshold for clicking near control points
        
        if (Math.abs(mouseX - attackX) < threshold) return 'attack';
        if (Math.abs(mouseX - decayX) < threshold) return 'decay';
        if (Math.abs(mouseX - sustainX) < threshold) return 'sustain';
        if (mouseX > sustainX) return 'release';
        
        return null;
    }
    
    updateEnvelopeFromMouse(layerIndex, phase, mouseX, mouseY, canvasWidth, canvasHeight) {
        const layer = this.layers[layerIndex];
        const padding = 10;
        const drawHeight = canvasHeight - padding * 2;
        
        // Normalize mouse Y to 0-1 range (inverted because canvas Y increases downward)
        const normalizedY = Math.max(0, Math.min(1, 1 - (mouseY - padding) / drawHeight));
        
        switch (phase) {
            case 'attack':
                // Attack time based on X position (0.01 to 2.0 seconds)
                const attackTime = Math.max(0.01, Math.min(2.0, ((mouseX - padding) / (canvasWidth - padding * 2)) * 2.0));
                layer.envelope.attack = attackTime;
                break;
                
            case 'decay':
                // Decay time and sustain level
                const decayTime = Math.max(0.01, Math.min(2.0, ((mouseX - padding) / (canvasWidth - padding * 2)) * 2.0));
                layer.envelope.decay = decayTime;
                layer.envelope.sustain = normalizedY;
                break;
                
            case 'sustain':
                // Only sustain level (Y position)
                layer.envelope.sustain = normalizedY;
                break;
                
            case 'release':
                // Release time based on distance from sustain end
                const releaseTime = Math.max(0.01, Math.min(5.0, ((mouseX - padding) / (canvasWidth - padding * 2)) * 5.0));
                layer.envelope.release = releaseTime;
                break;
        }
        
        // Redraw envelope
        const canvas = document.querySelector(`canvas[data-layer-index="${layerIndex}"]`);
        if (canvas) {
            const ctx = canvas.getContext('2d');
            this.drawEnvelope(ctx, layer.envelope);
            
            // Update value display
            this.updateEnvelopeValues(layerIndex);
            
            // Update audio
            this.updateAudio();
        }
    }
    
    
    // Modal functions for envelope editing
    openEnvelopeModal(layerIndex) {
        this.currentEditingLayerIndex = layerIndex;
        const layer = this.layers[layerIndex];
        if (!layer) return;
        
        // Set current values in modal
        const attackSlider = document.getElementById('modal-attack');
        const decaySlider = document.getElementById('modal-decay');
        const sustainSlider = document.getElementById('modal-sustain');
        const releaseSlider = document.getElementById('modal-release');
        
        attackSlider.value = layer.envelope.attack;
        decaySlider.value = layer.envelope.decay;
        sustainSlider.value = layer.envelope.sustain;
        releaseSlider.value = layer.envelope.release;
        
        // Update value displays
        this.updateModalValueDisplays();
        
        // Set up event listeners for real-time updates
        this.setupModalEventListeners();
        
        // Draw initial envelope preview
        this.drawModalEnvelopePreview();
        
        // Show modal
        const modal = document.getElementById('envelopeModal');
        modal.classList.add('show');
    }
    
    closeEnvelopeModal() {
        const modal = document.getElementById('envelopeModal');
        modal.classList.remove('show');
        this.currentEditingLayerIndex = null;
    }
    
    applyEnvelopeChanges() {
        if (this.currentEditingLayerIndex === null) return;
        
        const layer = this.layers[this.currentEditingLayerIndex];
        if (!layer) return;
        
        // Get values from modal
        const attack = parseFloat(document.getElementById('modal-attack').value);
        const decay = parseFloat(document.getElementById('modal-decay').value);
        const sustain = parseFloat(document.getElementById('modal-sustain').value);
        const release = parseFloat(document.getElementById('modal-release').value);
        
        // Update layer envelope
        layer.envelope = { attack, decay, sustain, release };
        
        // Update audio and UI
        this.updateAudio();
        this.updateLayerList();
        
        // Close modal
        this.closeEnvelopeModal();
    }
    
    setupModalEventListeners() {
        const sliders = ['modal-attack', 'modal-decay', 'modal-sustain', 'modal-release'];
        
        sliders.forEach(id => {
            const slider = document.getElementById(id);
            const handler = () => {
                this.updateModalValueDisplays();
                this.drawModalEnvelopePreview();
            };
            
            // Remove existing listeners to prevent duplicates
            slider.removeEventListener('input', handler);
            slider.addEventListener('input', handler);
        });
    }
    
    updateModalValueDisplays() {
        const attack = parseFloat(document.getElementById('modal-attack').value);
        const decay = parseFloat(document.getElementById('modal-decay').value);
        const sustain = parseFloat(document.getElementById('modal-sustain').value);
        const release = parseFloat(document.getElementById('modal-release').value);
        
        document.getElementById('modal-attack-value').textContent = `${attack.toFixed(2)}s`;
        document.getElementById('modal-decay-value').textContent = `${decay.toFixed(2)}s`;
        document.getElementById('modal-sustain-value').textContent = `${(sustain * 100).toFixed(0)}%`;
        document.getElementById('modal-release-value').textContent = `${release.toFixed(2)}s`;
    }
    
    drawModalEnvelopePreview() {
        const canvas = document.getElementById('modal-envelope-canvas');
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        
        // Get current envelope values
        const attack = parseFloat(document.getElementById('modal-attack').value);
        const decay = parseFloat(document.getElementById('modal-decay').value);
        const sustain = parseFloat(document.getElementById('modal-sustain').value);
        const release = parseFloat(document.getElementById('modal-release').value);
        
        // Clear canvas
        ctx.clearRect(0, 0, width, height);
        
        // Background
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(0, 0, width, height);
        
        // Grid lines
        ctx.strokeStyle = '#e1e5e9';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            const y = (height * i) / 4;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }
        
        // Calculate time scales
        const totalTime = attack + decay + 1.0 + release; // 1 second sustain for display
        const attackWidth = (attack / totalTime) * width;
        const decayWidth = (decay / totalTime) * width;
        const sustainWidth = (1.0 / totalTime) * width;
        const releaseWidth = (release / totalTime) * width;
        
        // Draw envelope curve
        ctx.strokeStyle = '#007bff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        
        const margin = 20;
        const drawHeight = height - 2 * margin;
        
        // Start point
        ctx.moveTo(margin, height - margin);
        
        // Attack phase
        ctx.lineTo(margin + attackWidth, margin);
        
        // Decay phase
        ctx.lineTo(margin + attackWidth + decayWidth, margin + (1 - sustain) * drawHeight);
        
        // Sustain phase
        ctx.lineTo(margin + attackWidth + decayWidth + sustainWidth, margin + (1 - sustain) * drawHeight);
        
        // Release phase
        ctx.lineTo(margin + attackWidth + decayWidth + sustainWidth + releaseWidth, height - margin);
        
        ctx.stroke();
        
        // Labels
        ctx.fillStyle = '#495057';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        
        ctx.fillText('A', margin + attackWidth / 2, height - 5);
        ctx.fillText('D', margin + attackWidth + decayWidth / 2, height - 5);
        ctx.fillText('S', margin + attackWidth + decayWidth + sustainWidth / 2, height - 5);
        ctx.fillText('R', margin + attackWidth + decayWidth + sustainWidth + releaseWidth / 2, height - 5);
    }
    
    updateEnvelopeValues(layerIndex) {
        const layer = this.layers[layerIndex];
        const canvas = document.querySelector(`canvas[data-layer-index="${layerIndex}"]`);
        if (!canvas) return;
        
        const valuesDiv = canvas.parentNode.querySelector('.envelope-values');
        if (valuesDiv) {
            valuesDiv.innerHTML = `
                <span>A: ${layer.envelope.attack.toFixed(2)}s</span>
                <span>D: ${layer.envelope.decay.toFixed(2)}s</span>
                <span>S: ${(layer.envelope.sustain * 100).toFixed(0)}%</span>
                <span>R: ${layer.envelope.release.toFixed(2)}s</span>
            `;
        }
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
        const combinedCoefficients = this.getCombinedCoefficients();
        this.currentCoefficients = combinedCoefficients;
        
        if (combinedCoefficients.length > 0) {
            await this.synthesizer.startSynthesis(combinedCoefficients);
        }
    }
    
    getCombinedCoefficients() {
        const combinedCoefficients = [];
        const coefficientMap = new Map();
        
        console.log(`Processing ${this.layers.length} layers`); // Debug log
        
        this.layers.forEach((layer, index) => {
            if (!layer.isVisible || layer.shape.vertices.length < 3 || !layer.shape.centerPoint) {
                console.log(`Skipping layer ${index}: not ready`); // Debug log
                return;
            }
            
            const layerCoefficients = this.synthesizer.computeFourierCoefficients(
                layer.shape.vertices,
                layer.shape.centerPoint
            );
            
            console.log(`Layer ${index} (${layer.isSubtractive ? 'subtractive' : 'additive'}): ${layerCoefficients.length} coefficients`); // Debug log
            
            layerCoefficients.forEach(coeff => {
                // Use layer frequency as base and multiply by harmonic number
                const actualFrequency = layer.frequency * coeff.frequency;
                // Use only frequency as key for proper additive/subtractive combining
                const key = `${actualFrequency.toFixed(3)}`; // Only frequency as key for proper layer combination
                const magnitude = layer.isSubtractive ? -coeff.magnitude : coeff.magnitude;
                
                console.log(`Layer ${index}: Freq ${actualFrequency}Hz, Pan ${layer.pan}, Key: ${key}, Magnitude: ${magnitude}`);
                
                if (coefficientMap.has(key)) {
                    const existing = coefficientMap.get(key);
                    const oldMagnitude = existing.magnitude;
                    // Combine magnitudes (additive/subtractive)
                    existing.magnitude += magnitude;
                    console.log(`Frequency ${actualFrequency}Hz: ${oldMagnitude} + ${magnitude} = ${existing.magnitude}`); // Debug log
                    
                    // For phase and envelope, use the stronger signal's parameters
                    if (Math.abs(magnitude) > Math.abs(existing.originalMagnitude)) {
                        existing.phase = coeff.phase;
                        existing.envelope = layer.envelope; // Use this layer's envelope
                        existing.originalMagnitude = magnitude;
                        existing.harmonicNumber = coeff.frequency; // Update harmonic number too
                    }
                    
                    // For pan, calculate weighted average based on magnitude
                    const totalMagnitude = Math.abs(existing.magnitude);
                    if (totalMagnitude > 0) {
                        const existingWeight = Math.abs(oldMagnitude) / totalMagnitude;
                        const newWeight = Math.abs(magnitude) / totalMagnitude;
                        existing.pan = (existing.pan * existingWeight) + (layer.pan * newWeight);
                    }
                } else {
                    coefficientMap.set(key, {
                        frequency: actualFrequency,
                        magnitude: magnitude,
                        phase: coeff.phase,
                        envelope: layer.envelope, // Include layer's envelope
                        pan: layer.pan, // Include layer's pan
                        originalMagnitude: magnitude,
                        harmonicNumber: coeff.frequency // Store original harmonic number for waveform display
                    });
                    console.log(`New frequency ${actualFrequency}Hz (${layer.frequency}Hz × ${coeff.frequency}): magnitude ${magnitude}`); // Debug log
                }
            });
        });
        
        // Convert map to array and filter out near-zero coefficients
        coefficientMap.forEach(coeff => {
            if (Math.abs(coeff.magnitude) > 0.001) { // Lower threshold to catch more coefficients
                combinedCoefficients.push({
                    frequency: coeff.frequency,
                    magnitude: Math.abs(coeff.magnitude), // Keep positive for synthesis
                    phase: coeff.phase,
                    envelope: coeff.envelope, // Include envelope from the strongest layer
                    pan: coeff.pan, // Include pan from the strongest layer
                    harmonicNumber: coeff.harmonicNumber // Include harmonic number for waveform display
                });
            }
        });
        
        console.log(`Final combined coefficients: ${combinedCoefficients.length}`); // Debug log
        return combinedCoefficients;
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
        this.currentCoefficients = this.getCombinedCoefficients();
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
        
        // Show spectrum if main synthesizer is playing OR if piano notes are active
        const hasActiveNotes = this.activeNotes && this.activeNotes.size > 0;
        if (!this.synthesizer.isPlaying && !hasActiveNotes) {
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
    
    createKeyToNoteMapping() {
        // Piano key mapping organized by keyboard rows
        // Bottom row (zxcvbnm) = Octave 3 (lowest)
        // Middle row (asdfghjkl) = Octave 4 (middle) 
        // Top row (qwertyuiop) = Octave 5 (highest)
        return {
            // Bottom row - Octave 3 (C3 to B3)
            'z': { note: 'C', frequency: 130.81, octave: 3 },
            'x': { note: 'D', frequency: 146.83, octave: 3 },
            'c': { note: 'E', frequency: 164.81, octave: 3 },
            'v': { note: 'F', frequency: 174.61, octave: 3 },
            'b': { note: 'G', frequency: 196.00, octave: 3 },
            'n': { note: 'A', frequency: 220.00, octave: 3 },
            'm': { note: 'B', frequency: 246.94, octave: 3 },
            
            // Middle row - Octave 4 (C4 to B4)  
            'a': { note: 'C', frequency: 261.63, octave: 4 },
            's': { note: 'D', frequency: 293.66, octave: 4 },
            'd': { note: 'E', frequency: 329.63, octave: 4 },
            'f': { note: 'F', frequency: 349.23, octave: 4 },
            'g': { note: 'G', frequency: 392.00, octave: 4 },
            'h': { note: 'A', frequency: 440.00, octave: 4 },
            'j': { note: 'B', frequency: 493.88, octave: 4 },
            
            // Top row - Octave 5 (C5 to B5)
            'q': { note: 'C', frequency: 523.25, octave: 5 },
            'w': { note: 'D', frequency: 587.33, octave: 5 },
            'e': { note: 'E', frequency: 659.25, octave: 5 },
            'r': { note: 'F', frequency: 698.46, octave: 5 },
            't': { note: 'G', frequency: 783.99, octave: 5 },
            'y': { note: 'A', frequency: 880.00, octave: 5 },
            'u': { note: 'B', frequency: 987.77, octave: 5 },
            
            // Black keys (sharps/flats) using nearby keys
            // Bottom row black keys (Octave 3)
            'k': { note: 'C#', frequency: 138.59, octave: 3 }, // Between Z(C3) and X(D3)
            'l': { note: 'D#', frequency: 155.56, octave: 3 }, // Between X(D3) and C(E3)
            ',': { note: 'F#', frequency: 185.00, octave: 3 }, // Between V(F3) and B(G3)
            '.': { note: 'G#', frequency: 207.65, octave: 3 }, // Between B(G3) and N(A3)
            '/': { note: 'A#', frequency: 233.08, octave: 3 }, // Between N(A3) and M(B3)
            
            // Middle row black keys (Octave 4) - using number row
            '1': { note: 'C#', frequency: 277.18, octave: 4 }, // Between A(C4) and S(D4)
            '2': { note: 'D#', frequency: 311.13, octave: 4 }, // Between S(D4) and D(E4)
            '4': { note: 'F#', frequency: 369.99, octave: 4 }, // Between F(F4) and G(G4)
            '5': { note: 'G#', frequency: 415.30, octave: 4 }, // Between G(G4) and H(A4)
            '6': { note: 'A#', frequency: 466.16, octave: 4 }, // Between H(A4) and J(B4)
            
            // Top row black keys (Octave 5) - continuing number row
            '7': { note: 'C#', frequency: 554.37, octave: 5 }, // Between Q(C5) and W(D5)
            '8': { note: 'D#', frequency: 622.25, octave: 5 }, // Between W(D5) and E(E5)
            '0': { note: 'F#', frequency: 739.99, octave: 5 }, // Between R(F5) and T(G5)
            '-': { note: 'G#', frequency: 830.61, octave: 5 }, // Between T(G5) and Y(A5)
            '=': { note: 'A#', frequency: 932.33, octave: 5 }  // Between Y(A5) and U(B5)
        };
    }
    
    handleKeyDown(e) {
        console.log('Key down event:', e.key, 'Target:', e.target.tagName);
        
        // Handle Tab key for layer cycling (allow on any element)
        if (e.key === 'Tab') {
            e.preventDefault();
            if (e.shiftKey) {
                this.cycleToPreviousLayer();
            } else {
                this.cycleToNextLayer();
            }
            return;
        }

        if (e.key === 'Backspace') {
            this.deleteVertex();
        }
        
        // Prevent triggering on input fields for other keys
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            console.log('Ignoring key press on input field');
            return;
        }
        
        const key = e.key.toLowerCase();
        const noteInfo = this.keyToNoteMap[key];
        
        console.log('Processing key:', key, 'Note info:', noteInfo, 'Already active:', this.activeNotes.has(key));
        
        if (noteInfo && !this.activeNotes.has(key)) {
            console.log('Playing note:', noteInfo);
            e.preventDefault();
            this.playNote(noteInfo, key).catch(err => console.error('Error playing note:', err));
        } else if (!noteInfo) {
            console.log('No note mapping for key:', key);
        }
    }
    
    handleKeyUp(e) {
        // Prevent triggering on input fields
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }
        
        const key = e.key.toLowerCase();
        
        if (this.activeNotes.has(key)) {
            e.preventDefault();
            this.stopNote(key);
        }
    }
    
    async playNote(noteInfo, key) {
        // Initialize audio context if needed
        if (!this.synthesizer.audioContext) {
            console.log('Initializing audio context for piano');
            await this.synthesizer.initAudio();
        }
        
        // Get combined coefficients from all layers (same as main synthesizer)
        const combinedCoefficients = this.getCombinedCoefficients();
        
        if (!combinedCoefficients || combinedCoefficients.length === 0) {
            console.log('No coefficients computed from any layers');
            return;
        }
        
        console.log(`Found ${combinedCoefficients.length} combined coefficients for note ${noteInfo.note}`);
        
        // Scale coefficients to the note frequency
        // Pitch shift the entire synth: multiply all frequencies by the ratio of note frequency to reference
        const referenceFrequency = 220; // A3 - same as default layer frequency
        const pitchRatio = noteInfo.frequency / referenceFrequency;
        
        const scaledCoefficients = combinedCoefficients.map(coeff => ({
            ...coeff,
            frequency: coeff.frequency * pitchRatio, // Scale ALL frequencies by the same ratio
            envelope: coeff.envelope || { attack: 0.1, decay: 0.2, sustain: 0.7, release: 0.5 }
        }));
        
        // Start synthesis for this note
        const noteOscillators = [];
        const noteGainNodes = [];
        
        console.log(`Starting synthesis for ${scaledCoefficients.length} harmonics`);
        
        scaledCoefficients.forEach(coeff => {
            if (coeff.magnitude > 0) {
                const oscillator = this.synthesizer.audioContext.createOscillator();
                const gainNode = this.synthesizer.audioContext.createGain();
                
                // Create stereo panning for piano
                const channelSplitter = this.synthesizer.audioContext.createChannelSplitter(2);
                const channelMerger = this.synthesizer.audioContext.createChannelMerger(2);
                const leftGain = this.synthesizer.audioContext.createGain();
                const rightGain = this.synthesizer.audioContext.createGain();
                
                oscillator.frequency.value = coeff.frequency;
                oscillator.type = 'sine';
                
                const baseGain = Math.min(Math.abs(coeff.magnitude) * 0.3, 0.2);
                
                // Apply ADSR envelope
                this.synthesizer.applyEnvelope(gainNode, coeff.envelope, baseGain);
                
                // Calculate left/right gain based on pan (-1 = left, 0 = center, 1 = right)
                const panValue = coeff.pan || 0;
                const leftAmount = (1 - panValue) * 0.5;
                const rightAmount = (1 + panValue) * 0.5;
                
                leftGain.gain.value = leftAmount;
                rightGain.gain.value = rightAmount;
                
                console.log(`Piano Pan ${panValue}: Left=${leftAmount.toFixed(2)}, Right=${rightAmount.toFixed(2)} for ${coeff.frequency}Hz`);
                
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
                channelMerger.connect(this.synthesizer.masterGain);
                
                oscillator.start();
                
                noteOscillators.push(oscillator);
                noteGainNodes.push(gainNode);
            }
        });
        
        // Store note info for cleanup
        this.activeNotes.set(key, {
            oscillators: noteOscillators,
            gainNodes: noteGainNodes,
            noteInfo: noteInfo
        });
        
        // Update visual feedback
        this.updatePianoVisualFeedback();
    }
    
    stopNote(key) {
        const noteData = this.activeNotes.get(key);
        if (!noteData) return;
        
        const now = this.synthesizer.audioContext.currentTime;
        const envelope = this.getActiveLayer()?.envelope || { release: 0.1 };
        
        // Apply release phase
        noteData.gainNodes.forEach(gainNode => {
            gainNode.gain.cancelScheduledValues(now);
            gainNode.gain.setValueAtTime(gainNode.gain.value, now);
            gainNode.gain.linearRampToValueAtTime(0, now + envelope.release);
        });
        
        // Stop oscillators after release
        setTimeout(() => {
            noteData.oscillators.forEach(osc => {
                try {
                    osc.stop();
                } catch (e) {
                    // Oscillator already stopped
                }
            });
        }, envelope.release * 1000);
        
        this.activeNotes.delete(key);
        
        // Update visual feedback
        this.updatePianoVisualFeedback();
    }
    
    setupPianoKeyListeners() {
        const pianoKeys = document.querySelectorAll('.piano-key');
        
        pianoKeys.forEach(keyElement => {
            const key = keyElement.dataset.key;
            
            // Mouse events for visual piano
            keyElement.addEventListener('mousedown', (e) => {
                e.preventDefault();
                const noteInfo = this.keyToNoteMap[key];
                if (noteInfo && !this.activeNotes.has(key)) {
                    this.playNote(noteInfo, key).catch(err => console.error('Error playing note:', err));
                }
            });
            
            keyElement.addEventListener('mouseup', (e) => {
                e.preventDefault();
                if (this.activeNotes.has(key)) {
                    this.stopNote(key);
                }
            });
            
            keyElement.addEventListener('mouseleave', (e) => {
                if (this.activeNotes.has(key)) {
                    this.stopNote(key);
                }
            });
        });
    }
    
    updatePianoVisualFeedback() {
        const pianoKeys = document.querySelectorAll('.piano-key');
        
        pianoKeys.forEach(keyElement => {
            const key = keyElement.dataset.key;
            if (this.activeNotes.has(key)) {
                keyElement.classList.add('active');
            } else {
                keyElement.classList.remove('active');
            }
        });
    }
    
}

let editor; // Make editor globally accessible

document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas');
    editor = new ShapeEditor(canvas);
});
