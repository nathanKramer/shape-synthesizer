import { VibratoEffect } from '../audio/VibratoEffect.js';
import { DelayEffect } from '../audio/DelayEffect.js';

export class EffectsManager {
    constructor(shapeEditor) {
        this.editor = shapeEditor;
        this.vibratoEffect = null;
        this.delayEffect = null;
        this.isGlobalBypass = false;
        this.setupEffectsUI();
    }
    
    async initializeEffects() {
        if (!this.editor.synthesizer.audioContext) {
            await this.editor.synthesizer.initAudio();
        }
        
        const effectsRack = this.editor.synthesizer.getEffectsRack();
        
        // Create and add vibrato effect (first in chain)
        this.vibratoEffect = new VibratoEffect(this.editor.synthesizer.audioContext);
        effectsRack.addEffect(this.vibratoEffect);
        
        // Create and add delay effect (after vibrato)
        this.delayEffect = new DelayEffect(this.editor.synthesizer.audioContext);
        effectsRack.addEffect(this.delayEffect);
        
        this.updateEffectsUI();
        this.updateArrowButtonStates();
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
        
        // Delay controls
        const delayEnabled = document.getElementById('delayEnabled');
        if (delayEnabled) {
            delayEnabled.addEventListener('change', (e) => {
                this.toggleDelayEnabled(e.target.checked);
            });
        }
        
        const delayTime = document.getElementById('delayTime');
        const delayTimeValue = document.getElementById('delayTimeValue');
        if (delayTime && delayTimeValue) {
            delayTime.addEventListener('input', (e) => {
                const time = parseFloat(e.target.value);
                delayTimeValue.textContent = `${time.toFixed(2)}s`;
                if (this.delayEffect) {
                    this.delayEffect.setDelayTime(time);
                }
            });
        }
        
        const delayFeedback = document.getElementById('delayFeedback');
        const delayFeedbackValue = document.getElementById('delayFeedbackValue');
        if (delayFeedback && delayFeedbackValue) {
            delayFeedback.addEventListener('input', (e) => {
                const feedback = parseFloat(e.target.value);
                delayFeedbackValue.textContent = `${Math.round(feedback * 100)}%`;
                if (this.delayEffect) {
                    this.delayEffect.setFeedback(feedback);
                }
            });
        }
        
        const delayWetLevel = document.getElementById('delayWetLevel');
        const delayWetLevelValue = document.getElementById('delayWetLevelValue');
        if (delayWetLevel && delayWetLevelValue) {
            delayWetLevel.addEventListener('input', (e) => {
                const wetLevel = parseFloat(e.target.value);
                delayWetLevelValue.textContent = `${Math.round(wetLevel * 100)}%`;
                if (this.delayEffect) {
                    this.delayEffect.setWetLevel(wetLevel);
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
    
    toggleDelayEnabled(enabled) {
        if (this.delayEffect) {
            this.delayEffect.setEnabled(enabled);
            
            // Rebuild the effects chain to reflect the change
            const effectsRack = this.editor.synthesizer.getEffectsRack();
            if (effectsRack) {
                effectsRack.rebuildEffectChain();
            }
        }
        
        // Auto-expand when enabled, auto-collapse when disabled
        this.setEffectCollapsed('delayEffect', !enabled);
        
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
        
        // Update delay effect UI
        const delayModule = document.getElementById('delayEffect');
        const delayStatus = document.getElementById('delayStatus');
        const delayEnabled = document.getElementById('delayEnabled');
        
        if (this.delayEffect && delayModule && delayStatus && delayEnabled) {
            const isEnabled = this.delayEffect.isEnabled() && !this.isGlobalBypass;
            
            // Update checkbox
            delayEnabled.checked = this.delayEffect.isEnabled();
            
            // Update status indicator
            if (isEnabled) {
                delayStatus.textContent = 'ON';
                delayStatus.className = 'effect-status on';
                delayModule.classList.add('enabled');
            } else {
                delayStatus.textContent = 'OFF';
                delayStatus.className = 'effect-status off';
                delayModule.classList.remove('enabled');
            }
            
            // Disable controls if globally bypassed
            const delayControls = delayModule.querySelectorAll('input');
            delayControls.forEach(control => {
                if (control.id !== 'delayEnabled') {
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
        
        // Set initial collapse state for delay (collapsed if disabled)
        const delayEnabled = this.delayEffect?.isEnabled() || false;
        this.setEffectCollapsed('delayEffect', !delayEnabled);
    }
    
    moveEffectUp(effectId) {
        const effectModule = document.getElementById(effectId);
        if (!effectModule) return;
        
        const previousSibling = effectModule.previousElementSibling;
        if (previousSibling && previousSibling.classList.contains('effect-module')) {
            // Move this effect before its previous sibling
            effectModule.parentNode.insertBefore(effectModule, previousSibling);
            this.updateEffectsOrder();
        }
    }
    
    moveEffectDown(effectId) {
        const effectModule = document.getElementById(effectId);
        if (!effectModule) return;
        
        const nextSibling = effectModule.nextElementSibling;
        if (nextSibling && nextSibling.classList.contains('effect-module')) {
            // Move this effect after its next sibling
            effectModule.parentNode.insertBefore(nextSibling, effectModule);
            this.updateEffectsOrder();
        }
    }
    
    updateEffectsOrder() {
        // Get current DOM order
        const modules = Array.from(document.querySelectorAll('.effect-module'));
        const orderedEffectTypes = modules.map(module => module.dataset.effectType);
        
        // Map effect types to effect objects
        const effectMap = {
            'vibrato': this.vibratoEffect,
            'delay': this.delayEffect
        };
        
        const newOrder = orderedEffectTypes
            .map(type => effectMap[type])
            .filter(effect => effect !== null && effect !== undefined);
        
        // Update the effects rack
        if (newOrder.length > 0) {
            const effectsRack = this.editor.synthesizer.getEffectsRack();
            if (effectsRack) {
                effectsRack.reorderEffects(newOrder);
            }
        }
        
        // Update button states based on position
        this.updateArrowButtonStates();
    }
    
    updateArrowButtonStates() {
        const modules = Array.from(document.querySelectorAll('.effect-module'));
        
        modules.forEach((module, index) => {
            const upBtn = module.querySelector('.effect-up-btn');
            const downBtn = module.querySelector('.effect-down-btn');
            
            if (upBtn) {
                upBtn.disabled = index === 0; // Disable if first
            }
            
            if (downBtn) {
                downBtn.disabled = index === modules.length - 1; // Disable if last
            }
        });
    }
}