export class EnvelopeModal {
    constructor(shapeEditor) {
        this.editor = shapeEditor;
    }
    
    openEnvelopeModal(layerIndex) {
        this.editor.currentEditingLayerIndex = layerIndex;
        const layer = this.editor.layers[layerIndex];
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
        this.editor.currentEditingLayerIndex = null;
    }
    
    applyEnvelopeChanges() {
        if (this.editor.currentEditingLayerIndex === null) return;
        
        const layer = this.editor.layers[this.editor.currentEditingLayerIndex];
        if (!layer) return;
        
        // Get values from modal
        const attack = parseFloat(document.getElementById('modal-attack').value);
        const decay = parseFloat(document.getElementById('modal-decay').value);
        const sustain = parseFloat(document.getElementById('modal-sustain').value);
        const release = parseFloat(document.getElementById('modal-release').value);
        
        // Update layer envelope
        layer.envelope = { attack, decay, sustain, release };
        
        // Update audio and UI
        this.editor.updateAudio();
        this.editor.updateLayerList();
        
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
}