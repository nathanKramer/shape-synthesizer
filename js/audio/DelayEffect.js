export class DelayEffect {
    constructor(audioContext) {
        this.audioContext = audioContext;
        this.enabled = false;
        
        // Default parameters
        this.delayTime = 0.3; // seconds - delay time
        this.feedback = 0.3; // 0-1 - how much delayed signal feeds back
        this.wetLevel = 0.5; // 0-1 - mix level of delayed signal
        
        // Audio nodes
        this.inputNode = null;
        this.outputNode = null;
        this.delayNode = null;
        this.feedbackGain = null;
        this.wetGain = null;
        this.dryGain = null;
        this.mixerNode = null;
        
        this.setupNodes();
    }
    
    setupNodes() {
        // Create the main processing nodes
        this.inputNode = this.audioContext.createGain();
        this.outputNode = this.audioContext.createGain();
        
        // Create delay line
        this.delayNode = this.audioContext.createDelay(2.0); // Max 2 seconds delay
        this.delayNode.delayTime.value = this.delayTime;
        
        // Create feedback loop
        this.feedbackGain = this.audioContext.createGain();
        this.feedbackGain.gain.value = this.feedback;
        
        // Create wet/dry mix controls
        this.wetGain = this.audioContext.createGain();
        this.dryGain = this.audioContext.createGain();
        this.mixerNode = this.audioContext.createGain();
        
        // Set initial mix levels
        this.updateMix();
        
        // Connect the delay effect:
        // Input splits to dry path and delay path
        this.inputNode.connect(this.dryGain); // Dry signal
        this.inputNode.connect(this.delayNode); // To delay
        
        // Delay output goes to wet gain and feedback
        this.delayNode.connect(this.wetGain); // Delayed signal to wet mix
        this.delayNode.connect(this.feedbackGain); // Delayed signal to feedback
        
        // Feedback loop: feedbackGain back to delay input
        this.feedbackGain.connect(this.delayNode);
        
        // Mix dry and wet signals
        this.dryGain.connect(this.mixerNode);
        this.wetGain.connect(this.mixerNode);
        
        // Output
        this.mixerNode.connect(this.outputNode);
    }
    
    updateMix() {
        // Wet/dry mix: wetLevel controls the balance
        // When wetLevel = 0: only dry signal
        // When wetLevel = 1: only wet signal  
        // When wetLevel = 0.5: equal mix
        this.dryGain.gain.value = 1 - this.wetLevel;
        this.wetGain.gain.value = this.wetLevel;
    }
    
    updateDelayTime() {
        if (this.delayNode) {
            // Smooth transition to avoid clicks
            const now = this.audioContext.currentTime;
            this.delayNode.delayTime.cancelScheduledValues(now);
            this.delayNode.delayTime.setValueAtTime(this.delayNode.delayTime.value, now);
            this.delayNode.delayTime.linearRampToValueAtTime(this.delayTime, now + 0.01);
        }
    }
    
    updateFeedback() {
        if (this.feedbackGain) {
            this.feedbackGain.gain.value = this.feedback;
        }
    }
    
    setDelayTime(delayTime) {
        this.delayTime = Math.max(0.01, Math.min(2.0, delayTime)); // Clamp between 0.01 and 2.0 seconds
        this.updateDelayTime();
    }
    
    setFeedback(feedback) {
        this.feedback = Math.max(0, Math.min(0.95, feedback)); // Clamp between 0 and 0.95 (avoid runaway feedback)
        this.updateFeedback();
    }
    
    setWetLevel(wetLevel) {
        this.wetLevel = Math.max(0, Math.min(1, wetLevel)); // Clamp between 0 and 1
        this.updateMix();
    }
    
    setEnabled(enabled) {
        this.enabled = enabled;
        
        if (enabled) {
            // Enable the effect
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
            delayTime: this.delayTime,
            feedback: this.feedback,
            wetLevel: this.wetLevel,
            enabled: this.enabled
        };
    }
    
    destroy() {
        // Disconnect all nodes to clean up
        if (this.inputNode) {
            this.inputNode.disconnect();
        }
        
        if (this.delayNode) {
            this.delayNode.disconnect();
        }
        
        if (this.feedbackGain) {
            this.feedbackGain.disconnect();
        }
        
        if (this.wetGain) {
            this.wetGain.disconnect();
        }
        
        if (this.dryGain) {
            this.dryGain.disconnect();
        }
        
        if (this.mixerNode) {
            this.mixerNode.disconnect();
        }
        
        if (this.outputNode) {
            this.outputNode.disconnect();
        }
    }
}