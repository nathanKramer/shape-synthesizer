export class AudioSynthesizer {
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