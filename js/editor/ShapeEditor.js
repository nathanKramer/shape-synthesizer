import { AudioSynthesizer } from '../audio/AudioSynthesizer.js';
import { Layer } from '../core/Layer.js';
import { Vertex } from '../core/Vertex.js';
import { CenterPoint } from '../core/CenterPoint.js';
import { InteractionHandler } from './InteractionHandler.js';
import { CanvasRenderer } from './CanvasRenderer.js';
import { AudioVisualizer } from '../ui/AudioVisualizer.js';
import { LayerManager } from '../ui/LayerManager.js';
import { EnvelopeModal } from '../ui/EnvelopeModal.js';

export class ShapeEditor {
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
        
        // Initialize component modules
        this.interactionHandler = new InteractionHandler(this);
        this.canvasRenderer = new CanvasRenderer(this);
        this.audioVisualizer = new AudioVisualizer(this);
        this.layerManager = new LayerManager(this);
        this.envelopeModal = new EnvelopeModal(this);
        
        this.setupUI();
        this.createInitialLayer();
        this.draw();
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
        
        // Shape preset buttons
        const squareBtn = document.getElementById('squareBtn');
        const circleBtn = document.getElementById('circleBtn');
        const triangleBtn = document.getElementById('triangleBtn');
        
        if (squareBtn) {
            squareBtn.addEventListener('click', () => {
                this.replaceActiveLayerShape('square');
            });
        } else {
            console.error('Square button not found');
        }
        
        if (circleBtn) {
            circleBtn.addEventListener('click', () => {
                this.replaceActiveLayerShape('circle');
            });
        } else {
            console.error('Circle button not found');
        }
        
        if (triangleBtn) {
            triangleBtn.addEventListener('click', () => {
                this.replaceActiveLayerShape('triangle');
            });
        } else {
            console.error('Triangle button not found');
        }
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
    
    replaceActiveLayerShape(shapeType) {
        const activeLayer = this.getActiveLayer();
        if (!activeLayer) return;
        
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const size = 100;
        
        this.selectedVertex = null;
        this.selectedAngle = null;
        
        switch (shapeType) {
            case 'square':
                activeLayer.createSquare(centerX, centerY, size * 1.2);
                break;
            case 'circle':
                activeLayer.createCircle(centerX, centerY, size);
                break;
            case 'triangle':
                activeLayer.createTriangle(centerX, centerY, size);
                break;
        }
        
        this.updateAudio();
        this.updateUI();
        this.draw();
    }
    
    // Delegate drawing to the CanvasRenderer
    draw() {
        this.canvasRenderer.draw();
    }
    
    // Delegate layer list update to LayerManager
    updateLayerList() {
        this.layerManager.updateLayerList();
    }
    
    // Delegate envelope modal methods to EnvelopeModal
    openEnvelopeModal(layerIndex) {
        this.envelopeModal.openEnvelopeModal(layerIndex);
    }
    
    closeEnvelopeModal() {
        this.envelopeModal.closeEnvelopeModal();
    }
    
    applyEnvelopeChanges() {
        this.envelopeModal.applyEnvelopeChanges();
    }
    
    updateUI() {
        const activeLayer = this.getActiveLayer();
        const vertexCount = activeLayer ? activeLayer.shape.vertices.length : 0;
        document.getElementById('vertexCount').textContent = `Vertices: ${vertexCount}`;
        document.getElementById('deleteVertexBtn').disabled = !this.selectedVertex;
        
        // Update layer list
        this.updateLayerList();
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
    
    toggleLayerMute(index) {
        if (index >= 0 && index < this.layers.length) {
            this.layers[index].isMuted = !this.layers[index].isMuted;
            this.updateAudio();
            this.updateUI();
            this.draw();
        }
    }
    
    toggleLayerSolo(index) {
        if (index >= 0 && index < this.layers.length) {
            this.layers[index].isSolo = !this.layers[index].isSolo;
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
        duplicatedLayer.isMuted = false; // Don't copy mute state
        duplicatedLayer.isSolo = false; // Don't copy solo state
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
        const numSamples = 1024;
        let combinedWaveform = new Array(numSamples).fill(0);
        
        console.log(`Processing ${this.layers.length} layers`); // Debug log
        
        // Check if any layers are solo'd
        const hasSoloedLayers = this.layers.some(layer => layer.isSolo);
        
        this.layers.forEach((layer, index) => {
            if (!layer.isVisible || layer.shape.vertices.length < 3 || !layer.shape.centerPoint) {
                console.log(`Skipping layer ${index}: not ready`); // Debug log
                return;
            }
            
            // Solo/Mute logic:
            // - If any layer is solo'd, only play solo'd layers
            // - If no layers are solo'd, play all non-muted layers
            // - Solo overrides mute (solo'd layers play even if muted)
            const shouldPlay = hasSoloedLayers ? layer.isSolo : !layer.isMuted;
            if (!shouldPlay) {
                console.log(`Skipping layer ${index}: ${hasSoloedLayers ? 'not solo' : 'muted'}`); // Debug log
                return;
            }
            
            const layerCoefficients = this.synthesizer.computeShapeProjectionCoefficients(
                layer.shape.vertices,
                layer.shape.centerPoint
            );
            
            // Add this layer's waveform to the combined waveform
            if (this.synthesizer.lastWaveform) {
                const layerWaveform = this.synthesizer.lastWaveform;
                const sign = layer.isSubtractive ? -1 : 1;
                
                for (let i = 0; i < Math.min(numSamples, layerWaveform.length); i++) {
                    combinedWaveform[i] += sign * layerWaveform[i];
                }
            }
            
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
        
        // Store the combined waveform for preview
        this.synthesizer.setCombinedWaveform(combinedWaveform);
        
        console.log(`Final combined coefficients: ${combinedCoefficients.length}`); // Debug log
        console.log('Combined waveform sample:', combinedWaveform.slice(0, 10).map(v => v.toFixed(2)));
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