export class EffectsRack {
    constructor(audioContext) {
        this.audioContext = audioContext;
        this.effects = [];
        this.inputNode = null;
        this.outputNode = null;
        this.bypassNode = null;
        this.setupNodes();
    }
    
    setupNodes() {
        // Create the main routing nodes
        this.inputNode = this.audioContext.createGain();
        this.outputNode = this.audioContext.createGain();
        this.bypassNode = this.audioContext.createGain();
        
        // Default: direct connection (no effects)
        this.inputNode.connect(this.bypassNode);
        this.bypassNode.connect(this.outputNode);
    }
    
    addEffect(effect) {
        this.effects.push(effect);
        this.rebuildEffectChain();
        return effect;
    }
    
    removeEffect(effect) {
        const index = this.effects.indexOf(effect);
        if (index > -1) {
            // Clean up the effect before removing it
            if (effect && typeof effect.destroy === 'function') {
                effect.destroy();
            }
            this.effects.splice(index, 1);
            this.rebuildEffectChain();
        }
    }
    
    rebuildEffectChain() {
        // Disconnect all existing connections
        this.inputNode.disconnect();
        this.bypassNode.disconnect();
        
        if (this.effects.length === 0) {
            // No effects - direct connection
            this.inputNode.connect(this.bypassNode);
            this.bypassNode.connect(this.outputNode);
            return;
        }
        
        // Build the effects chain
        let currentNode = this.inputNode;
        
        for (let i = 0; i < this.effects.length; i++) {
            const effect = this.effects[i];
            
            if (effect.isEnabled()) {
                // Connect to effect
                currentNode.connect(effect.getInputNode());
                currentNode = effect.getOutputNode();
            } else {
                // Skip disabled effect - maintain connection
                // (currentNode stays the same)
            }
        }
        
        // Connect final node to output
        currentNode.connect(this.outputNode);
        
        // Also maintain bypass connection for dry/wet mixing if needed
        this.inputNode.connect(this.bypassNode);
        this.bypassNode.connect(this.outputNode);
        
        // Adjust bypass gain based on whether effects are enabled
        const hasEnabledEffects = this.effects.some(effect => effect.isEnabled());
        this.bypassNode.gain.value = hasEnabledEffects ? 0 : 1;
    }
    
    getInputNode() {
        return this.inputNode;
    }
    
    getOutputNode() {
        return this.outputNode;
    }
    
    setBypass(bypass) {
        if (bypass) {
            this.bypassNode.gain.value = 1;
            // Disconnect effects chain
            this.inputNode.disconnect();
            this.inputNode.connect(this.bypassNode);
        } else {
            this.bypassNode.gain.value = 0;
            this.rebuildEffectChain();
        }
    }
    
    getEffects() {
        return [...this.effects];
    }
    
    reorderEffects(newOrder) {
        // newOrder should be an array of effect objects in the desired order
        if (!Array.isArray(newOrder) || newOrder.length !== this.effects.length) {
            throw new Error('Invalid reorder array: must contain all effects exactly once');
        }
        
        // Verify all effects are present
        const currentEffectSet = new Set(this.effects);
        const newOrderSet = new Set(newOrder);
        if (currentEffectSet.size !== newOrderSet.size || 
            ![...currentEffectSet].every(effect => newOrderSet.has(effect))) {
            throw new Error('Invalid reorder array: must contain all current effects');
        }
        
        // Update the effects array
        this.effects = [...newOrder];
        
        // Rebuild the audio chain with new order
        this.rebuildEffectChain();
    }
    
    moveEffect(fromIndex, toIndex) {
        if (fromIndex < 0 || fromIndex >= this.effects.length || 
            toIndex < 0 || toIndex >= this.effects.length) {
            throw new Error('Invalid indices for moveEffect');
        }
        
        // Remove effect from old position and insert at new position
        const effect = this.effects.splice(fromIndex, 1)[0];
        this.effects.splice(toIndex, 0, effect);
        
        // Rebuild the audio chain
        this.rebuildEffectChain();
    }
}