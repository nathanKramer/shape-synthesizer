export class VibratoEffect {
    constructor(audioContext) {
        this.audioContext = audioContext;
        this.enabled = false;
        
        // Default parameters
        this.rate = 5.0; // Hz - how fast the vibrato oscillates
        this.depth = 0.02; // Depth of frequency modulation (as a ratio)
        
        // Audio nodes
        this.inputNode = null;
        this.outputNode = null;
        this.lfoOscillator = null;
        this.lfoGain = null;
        this.delayNode = null;
        
        this.setupNodes();
    }
    
    setupNodes() {
        // Create the main processing nodes
        this.inputNode = this.audioContext.createGain();
        this.outputNode = this.audioContext.createGain();
        
        // Create LFO (Low Frequency Oscillator) for vibrato
        this.lfoOscillator = this.audioContext.createOscillator();
        this.lfoGain = this.audioContext.createGain();
        
        // Create delay node for frequency modulation
        this.delayNode = this.audioContext.createDelay(0.1); // Max 100ms delay
        
        // Configure LFO
        this.lfoOscillator.type = 'sine';
        this.lfoOscillator.frequency.value = this.rate;
        
        // Configure LFO gain (controls vibrato depth)
        this.updateDepth();
        
        // Connect LFO to delay time for frequency modulation effect
        this.lfoOscillator.connect(this.lfoGain);
        this.lfoGain.connect(this.delayNode.delayTime);
        
        // Set base delay time (small delay for frequency modulation)
        this.delayNode.delayTime.value = 0.005; // 5ms base delay
        
        // Connect audio path
        this.inputNode.connect(this.delayNode);
        this.delayNode.connect(this.outputNode);
        
        // Start the LFO
        this.lfoOscillator.start();
    }
    
    updateDepth() {
        // Convert depth percentage to delay modulation amount
        // Deeper vibrato = more delay time modulation
        this.lfoGain.gain.value = this.depth * 0.002; // Scale to reasonable delay modulation
    }
    
    updateRate() {
        if (this.lfoOscillator) {
            this.lfoOscillator.frequency.value = this.rate;
        }
    }
    
    setRate(rate) {
        this.rate = Math.max(0.1, Math.min(20, rate)); // Clamp between 0.1 and 20 Hz
        this.updateRate();
    }
    
    setDepth(depth) {
        this.depth = Math.max(0, Math.min(1, depth)); // Clamp between 0 and 1
        this.updateDepth();
    }
    
    setEnabled(enabled) {
        this.enabled = enabled;
        
        if (enabled) {
            // Enable the effect by adjusting gain
            this.outputNode.gain.value = 1;
        } else {
            // Bypass the effect
            this.outputNode.gain.value = 1;
            // Note: We keep the effect running but could add true bypass later
        }
    }
    
    isEnabled() {
        return this.enabled;
    }
    
    getInputNode() {
        return this.inputNode;
    }
    
    getOutputNode() {
        return this.outputNode;
    }
    
    getParameters() {
        return {
            rate: this.rate,
            depth: this.depth,
            enabled: this.enabled
        };
    }
    
    destroy() {
        if (this.lfoOscillator) {
            this.lfoOscillator.stop();
            this.lfoOscillator.disconnect();
        }
        
        if (this.lfoGain) {
            this.lfoGain.disconnect();
        }
        
        if (this.delayNode) {
            this.delayNode.disconnect();
        }
        
        if (this.inputNode) {
            this.inputNode.disconnect();
        }
        
        if (this.outputNode) {
            this.outputNode.disconnect();
        }
    }
}