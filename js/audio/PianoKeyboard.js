export class PianoKeyboard {
    constructor(synthesizer) {
        this.synthesizer = synthesizer;
        this.activeNotes = new Map();
        this.keyToNoteMap = this.createKeyMapping();
        this.setupEventListeners();
    }
    
    createKeyMapping() {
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
    
    setupEventListeners() {
        // Keyboard event listeners
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
        
        // Visual piano key event listeners
        this.setupPianoKeyListeners();
    }
    
    handleKeyDown(e) {
        console.log('Key down event:', e.key, 'Target:', e.target.tagName);
        
        // Prevent triggering on input fields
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
    
    async playNote(noteInfo, key, getCombinedCoefficients, getActiveLayer) {
        // Initialize audio context if needed
        if (!this.synthesizer.audioContext) {
            console.log('Initializing audio context for piano');
            await this.synthesizer.initAudio();
        }
        
        // Get combined coefficients from all layers (same as main synthesizer)
        const combinedCoefficients = getCombinedCoefficients();
        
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
    
    stopNote(key, getActiveLayer) {
        const noteData = this.activeNotes.get(key);
        if (!noteData) return;
        
        const now = this.synthesizer.audioContext.currentTime;
        const envelope = getActiveLayer()?.envelope || { release: 0.1 };
        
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