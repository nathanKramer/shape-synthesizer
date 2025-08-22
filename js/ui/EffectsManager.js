import { VibratoEffect } from '../audio/VibratoEffect.js';

export class EffectsManager {
    constructor(shapeEditor) {
        this.editor = shapeEditor;
        this.vibratoEffect = null;
        this.isGlobalBypass = false;
        this.setupEffectsUI();
    }
    
    async initializeEffects() {
        if (!this.editor.synthesizer.audioContext) {
            await this.editor.synthesizer.initAudio();
        }
        
        const effectsRack = this.editor.synthesizer.getEffectsRack();
        
        // Create and add vibrato effect
        this.vibratoEffect = new VibratoEffect(this.editor.synthesizer.audioContext);
        effectsRack.addEffect(this.vibratoEffect);
        
        this.updateEffectsUI();
    }
    
    setupEffectsUI() {
        // Global bypass toggle
        const effectsToggle = document.getElementById('effectsToggle');
        if (effectsToggle) {
            effectsToggle.addEventListener('click', () => {
                this.toggleGlobalBypass();
            });
        }
        
        // Vibrato controls
        const vibratoEnabled = document.getElementById('vibratoEnabled');
        if (vibratoEnabled) {
            vibratoEnabled.addEventListener('change', (e) => {
                this.toggleVibratoEnabled(e.target.checked);
            });
        }
        
        const vibratoRate = document.getElementById('vibratoRate');
        const vibratoRateValue = document.getElementById('vibratoRateValue');
        if (vibratoRate && vibratoRateValue) {
            vibratoRate.addEventListener('input', (e) => {
                const rate = parseFloat(e.target.value);
                vibratoRateValue.textContent = rate.toFixed(1);
                if (this.vibratoEffect) {
                    this.vibratoEffect.setRate(rate);
                }
            });
        }
        
        const vibratoDepth = document.getElementById('vibratoDepth');
        const vibratoDepthValue = document.getElementById('vibratoDepthValue');
        if (vibratoDepth && vibratoDepthValue) {
            vibratoDepth.addEventListener('input', (e) => {
                const depth = parseFloat(e.target.value);
                vibratoDepthValue.textContent = `${Math.round(depth * 100)}%`;
                if (this.vibratoEffect) {
                    this.vibratoEffect.setDepth(depth);
                }
            });
        }
    }
    
    toggleGlobalBypass() {
        this.isGlobalBypass = !this.isGlobalBypass;
        
        const effectsRack = this.editor.synthesizer.getEffectsRack();
        if (effectsRack) {
            effectsRack.setBypass(this.isGlobalBypass);
        }
        
        this.updateEffectsUI();
    }
    
    toggleVibratoEnabled(enabled) {
        if (this.vibratoEffect) {
            this.vibratoEffect.setEnabled(enabled);
            
            // Rebuild the effects chain to reflect the change
            const effectsRack = this.editor.synthesizer.getEffectsRack();
            if (effectsRack) {
                effectsRack.rebuildEffectChain();
            }
        }
        
        // Auto-expand when enabled, auto-collapse when disabled
        this.setEffectCollapsed('vibratoEffect', !enabled);
        
        this.updateEffectsUI();
    }
    
    toggleEffectCollapse(effectId) {
        const effectModule = document.getElementById(effectId);
        if (effectModule) {
            const isCollapsed = effectModule.classList.contains('collapsed');
            this.setEffectCollapsed(effectId, !isCollapsed);
        }
    }
    
    setEffectCollapsed(effectId, collapsed) {
        const effectModule = document.getElementById(effectId);
        if (effectModule) {
            if (collapsed) {
                effectModule.classList.add('collapsed');
            } else {
                effectModule.classList.remove('collapsed');
            }
        }
    }
    
    updateEffectsUI() {
        // Update global bypass button
        const effectsToggle = document.getElementById('effectsToggle');
        if (effectsToggle) {
            if (this.isGlobalBypass) {
                effectsToggle.textContent = 'Enable All';
                effectsToggle.classList.add('bypassed');
            } else {
                effectsToggle.textContent = 'Bypass All';
                effectsToggle.classList.remove('bypassed');
            }
        }
        
        // Update vibrato effect UI
        const vibratoModule = document.getElementById('vibratoEffect');
        const vibratoStatus = document.getElementById('vibratoStatus');
        const vibratoEnabled = document.getElementById('vibratoEnabled');
        
        if (this.vibratoEffect && vibratoModule && vibratoStatus && vibratoEnabled) {
            const isEnabled = this.vibratoEffect.isEnabled() && !this.isGlobalBypass;
            
            // Update checkbox
            vibratoEnabled.checked = this.vibratoEffect.isEnabled();
            
            // Update status indicator
            if (isEnabled) {
                vibratoStatus.textContent = 'ON';
                vibratoStatus.className = 'effect-status on';
                vibratoModule.classList.add('enabled');
            } else {
                vibratoStatus.textContent = 'OFF';
                vibratoStatus.className = 'effect-status off';
                vibratoModule.classList.remove('enabled');
            }
            
            // Disable controls if globally bypassed
            const vibratoControls = vibratoModule.querySelectorAll('input');
            vibratoControls.forEach(control => {
                if (control.id !== 'vibratoEnabled') {
                    control.disabled = this.isGlobalBypass;
                }
            });
        }
    }
    
    // Method to be called when audio is initialized
    async onAudioInitialized() {
        if (!this.vibratoEffect) {
            await this.initializeEffects();
        }
        
        // Initialize collapse state based on enabled state
        this.updateCollapseStates();
    }
    
    updateCollapseStates() {
        // Set initial collapse state for vibrato (collapsed if disabled)
        const vibratoEnabled = this.vibratoEffect?.isEnabled() || false;
        this.setEffectCollapsed('vibratoEffect', !vibratoEnabled);
    }
}