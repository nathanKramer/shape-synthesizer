import { EffectsRack } from './EffectsRack.js';

export class AudioSynthesizer {
    constructor() {
        this.audioContext = null;
        this.oscillators = [];
        this.gainNodes = [];
        this.masterGain = null;
        this.effectsRack = null;
        this.analyser = null;
        this.isPlaying = false;
        this.volume = 0.5;
        this.maxHarmonics = 20;
        this.lastWaveform = null; // Store the original shape projection waveform
        this.combinedWaveform = null; // Store the combined multi-layer waveform
    }
    
    async initAudio() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.audioContext.createGain();
            this.effectsRack = new EffectsRack(this.audioContext);
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            
            // Audio chain: masterGain -> effectsRack -> analyser -> destination
            this.masterGain.connect(this.effectsRack.getInputNode());
            this.effectsRack.getOutputNode().connect(this.analyser);
            this.analyser.connect(this.audioContext.destination);
            
            this.masterGain.gain.value = this.volume;
        }
        
        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }
    }
    
    computeShapeProjectionCoefficients(vertices, centerPoint) {
        if (!vertices || vertices.length < 3) return [];
        
        // Simple harmonic motion: trace the shape perimeter and project y-coordinates
        const coefficients = [];
        const numSamples = 1024; // Higher resolution for better accuracy
        const waveform = [];
        
        // Step 1: Create perimeter points by interpolating between vertices
        const perimeterPoints = this.generatePerimeterPoints(vertices, numSamples);
        
        // Step 2: Project y-coordinates of perimeter points to create waveform
        for (let i = 0; i < numSamples; i++) {
            const point = perimeterPoints[i];
            // Simple harmonic motion: use y-coordinate relative to center as waveform value
            const yCoordinate = point.y - centerPoint.y;
            waveform.push(yCoordinate);
        }
        
        // Store the original waveform for preview
        this.lastWaveform = [...waveform];
        
        // Debug: Log first few waveform values to see the pattern
        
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
    
    generatePerimeterPoints(vertices, numSamples) {
        const perimeterPoints = [];
        
        // Calculate total perimeter length and cumulative distances
        const segmentLengths = [];
        const cumulativeDistances = [0];
        let totalLength = 0;
        
        for (let i = 0; i < vertices.length; i++) {
            const vertex1 = vertices[i];
            const vertex2 = vertices[(i + 1) % vertices.length];
            const length = Math.sqrt(
                Math.pow(vertex2.x - vertex1.x, 2) + 
                Math.pow(vertex2.y - vertex1.y, 2)
            );
            segmentLengths.push(length);
            totalLength += length;
            cumulativeDistances.push(totalLength);
        }
        
        // Generate points evenly spaced around the perimeter
        for (let i = 0; i < numSamples; i++) {
            const targetDistance = (i / numSamples) * totalLength;
            
            // Find which segment contains this distance
            let segmentIndex = 0;
            for (let j = 0; j < cumulativeDistances.length - 1; j++) {
                if (targetDistance >= cumulativeDistances[j] && targetDistance < cumulativeDistances[j + 1]) {
                    segmentIndex = j;
                    break;
                }
            }
            
            // Handle the edge case where targetDistance equals totalLength
            if (targetDistance >= totalLength) {
                segmentIndex = segmentLengths.length - 1;
            }
            
            // Interpolate within the segment
            const segmentStart = cumulativeDistances[segmentIndex];
            const segmentLength = segmentLengths[segmentIndex];
            const distanceIntoSegment = targetDistance - segmentStart;
            const t = segmentLength > 0 ? distanceIntoSegment / segmentLength : 0;
            
            const vertex1 = vertices[segmentIndex];
            const vertex2 = vertices[(segmentIndex + 1) % vertices.length];
            
            const point = {
                x: vertex1.x + t * (vertex2.x - vertex1.x),
                y: vertex1.y + t * (vertex2.y - vertex1.y)
            };
            
            perimeterPoints.push(point);
        }
        
        return perimeterPoints;
    }
    
    
    async startSynthesis(coefficients) {
        await this.initAudio();
        this.stopSynthesis();
        
        this.oscillators = [];
        this.gainNodes = [];
        
        // Use the unified oscillator creation method
        const result = this.createOscillatorsFromCoefficients(coefficients, this.gainNodes, this.oscillators);
        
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
    
    setCombinedWaveform(waveform) {
        this.combinedWaveform = waveform ? [...waveform] : null;
    }
    
    getEffectsRack() {
        return this.effectsRack;
    }
    
    // Unified method for creating oscillators from coefficients
    createOscillatorsFromCoefficients(coefficients, outputGainNodes = null, outputOscillators = null) {
        const createdOscillators = outputOscillators || [];
        const createdGainNodes = outputGainNodes || [];
        
        coefficients.forEach((coeff) => {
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
                
                createdOscillators.push(oscillator);
                createdGainNodes.push(gainNode);
            }
        });
        
        return { oscillators: createdOscillators, gainNodes: createdGainNodes };
    }
    
    // Method for creating a note with pitch scaling
    async createNote(baseCoefficients, noteFrequency, referenceFrequency = 220) {
        await this.initAudio();
        
        // Scale coefficients to the note frequency
        const pitchRatio = noteFrequency / referenceFrequency;
        const scaledCoefficients = baseCoefficients.map(coeff => ({
            ...coeff,
            frequency: coeff.frequency * pitchRatio,
            envelope: coeff.envelope || { attack: 0.1, decay: 0.2, sustain: 0.7, release: 0.5 }
        }));
        
        // Create oscillators for this note
        const noteOscillators = [];
        const noteGainNodes = [];
        const result = this.createOscillatorsFromCoefficients(scaledCoefficients, noteGainNodes, noteOscillators);
        
        return {
            oscillators: result.oscillators,
            gainNodes: result.gainNodes,
            frequency: noteFrequency
        };
    }
    
    // Method for stopping a specific note
    stopNote(noteData, releaseTime = 0.1) {
        if (!noteData || !noteData.gainNodes) return;
        
        const now = this.audioContext.currentTime;
        
        // Apply release phase to all gain nodes
        noteData.gainNodes.forEach(gainNode => {
            gainNode.gain.cancelScheduledValues(now);
            gainNode.gain.setValueAtTime(gainNode.gain.value, now);
            gainNode.gain.linearRampToValueAtTime(0, now + releaseTime);
        });
        
        // Stop oscillators after release and clean up references
        setTimeout(() => {
            noteData.oscillators.forEach(osc => {
                try {
                    osc.stop();
                    osc.disconnect(); // Explicitly disconnect to help GC
                } catch (e) {
                    // Oscillator already stopped
                }
            });
            
            // Clean up gain nodes
            noteData.gainNodes.forEach(gainNode => {
                try {
                    gainNode.disconnect();
                } catch (e) {
                    // Already disconnected
                }
            });
            
            // Clear the arrays to help garbage collection
            noteData.oscillators.length = 0;
            noteData.gainNodes.length = 0;
        }, releaseTime * 1000);
    }

    generateWaveform(coefficients, sampleCount = 512) {
        // Use the combined multi-layer waveform if available (priority over single layer)
        if (this.combinedWaveform && this.combinedWaveform.length > 0) {
            const waveform = new Float32Array(sampleCount);
            const originalLength = this.combinedWaveform.length;
            
            // Resample the combined waveform to match the requested sample count
            for (let i = 0; i < sampleCount; i++) {
                const sourceIndex = (i / sampleCount) * originalLength;
                const index1 = Math.floor(sourceIndex);
                const index2 = Math.min(index1 + 1, originalLength - 1);
                const t = sourceIndex - index1;
                
                // Linear interpolation
                const value1 = this.combinedWaveform[index1] || 0;
                const value2 = this.combinedWaveform[index2] || 0;
                waveform[i] = value1 + t * (value2 - value1);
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
        
        // Use the single layer waveform if available
        if (this.lastWaveform && this.lastWaveform.length > 0) {
            const waveform = new Float32Array(sampleCount);
            const originalLength = this.lastWaveform.length;
            
            // Resample the original waveform to match the requested sample count
            for (let i = 0; i < sampleCount; i++) {
                const sourceIndex = (i / sampleCount) * originalLength;
                const index1 = Math.floor(sourceIndex);
                const index2 = Math.min(index1 + 1, originalLength - 1);
                const t = sourceIndex - index1;
                
                // Linear interpolation
                const value1 = this.lastWaveform[index1] || 0;
                const value2 = this.lastWaveform[index2] || 0;
                waveform[i] = value1 + t * (value2 - value1);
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
        
        // Fallback: reconstruct from harmonics if no original waveform available
        const waveform = new Float32Array(sampleCount);
        
        if (!coefficients || coefficients.length === 0) {
            return waveform; // Return silence if no coefficients
        }
        
        // Generate one cycle of the waveform by summing all harmonics
        for (let i = 0; i < sampleCount; i++) {
            const t = (i / sampleCount) * 2 * Math.PI; // One full cycle
            let sample = 0;
            
            for (const coeff of coefficients) {
                // Use frequency property (not harmonicNumber)
                const harmonicNumber = coeff.frequency || 1;
                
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