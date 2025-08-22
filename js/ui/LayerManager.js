export class LayerManager {
    constructor(shapeEditor) {
        this.editor = shapeEditor;
    }
    
    updateLayerList() {
        const layerList = document.getElementById('layerList');
        if (!layerList) return;
        
        layerList.innerHTML = '';
        this.editor.layers.forEach((layer, index) => {
            const layerDiv = document.createElement('div');
            layerDiv.className = `layer-item ${layer.isActive ? 'active' : ''}`;
            const modeClass = layer.isSubtractive ? 'subtractive' : 'additive';
            const modeSymbol = layer.isSubtractive ? '-' : '+';
            const toggleText = layer.isSubtractive ? 'Make +' : 'Make -';
            const toggleClass = layer.isSubtractive ? 'additive' : 'subtractive';
            
            // Make the entire layer clickable to select it
            layerDiv.addEventListener('click', (e) => {
                // Don't trigger layer selection if clicking on controls, mode badge, or edit button
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || 
                    e.target.classList.contains('layer-mode-badge') ||
                    e.target.classList.contains('envelope-edit-btn')) {
                    return;
                }
                this.editor.setActiveLayer(index);
            });
            
            layerDiv.innerHTML = `
                <div class="layer-header">
                    <div class="layer-info">
                        <div class="layer-mode-badge ${modeClass}" onclick="editor.toggleLayerMode(${index})" title="Click to toggle additive/subtractive mode" style="cursor: pointer;">${modeSymbol}</div>
                        <span>${layer.name}${layer.isActive ? ' ✓' : ''}</span>
                    </div>
                    <div class="layer-controls-group">
                        <div class="layer-frequency">
                            <label style="font-size: 12px; color: #6c757d; margin-bottom: 4px; display: block;">Frequency</label>
                            <input type="number" 
                                   value="${layer.frequency}" 
                                   min="20" 
                                   max="2000" 
                                   step="1" 
                                   onchange="editor.updateLayerFrequency(${index}, this.value)"
                                   onblur="editor.validateLayerFrequency(${index}, this)"
                                   style="width: 80px; padding: 4px 6px; border: 1px solid #ddd; border-radius: 4px; font-size: 12px;">
                            <span style="font-size: 10px; color: #6c757d;">Hz</span>
                        </div>
                        <div class="layer-pan">
                            <label style="font-size: 12px; color: #6c757d; margin-bottom: 4px; display: block;">Pan</label>
                            <input type="number" 
                                   value="${layer.pan}" 
                                   min="-1" 
                                   max="1" 
                                   step="0.1" 
                                   id="pan-input-${index}"
                                   onchange="editor.updateLayerPan(${index}, this.value)"
                                   onblur="editor.validateLayerPan(${index}, this)"
                                   style="width: 60px; padding: 4px 6px; border: 1px solid #ddd; border-radius: 4px; font-size: 12px; text-align: center;">
                            <span style="font-size: 10px; color: #6c757d; display: block; text-align: center; margin-top: 2px;">
                                L ← → R
                            </span>
                        </div>
                    </div>
                </div>
                <div class="layer-actions" style="display: flex; justify-content: center; gap: 6px; padding-top: 8px; border-top: 1px solid #dee2e6; margin-top: 8px;">
                    <button class="mute-btn ${layer.isMuted ? 'active' : ''}" onclick="editor.toggleLayerMute(${index})" title="${layer.isMuted ? 'Unmute layer' : 'Mute layer'}">${layer.isMuted ? '🔇' : '🔊'}</button>
                    <button class="solo-btn ${layer.isSolo ? 'active' : ''}" onclick="editor.toggleLayerSolo(${index})" title="${layer.isSolo ? 'Unsolo layer' : 'Solo layer'}">S</button>
                    <button class="secondary" onclick="editor.duplicateLayer(${index})" title="Duplicate layer">📋</button>
                    ${this.editor.layers.length > 1 ? `<button class="danger" onclick="editor.deleteLayer(${index})" title="Delete layer">🗑️</button>` : ''}
                </div>
                <div class="layer-envelope">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                        <label style="font-size: 11px; color: #6c757d; font-weight: bold; margin: 0;">ADSR Envelope</label>
                        <button class="envelope-edit-btn" onclick="editor.openEnvelopeModal(${index})" title="Edit envelope parameters" style="padding: 2px 6px; font-size: 10px; border-radius: 3px; background: #007bff; color: white; border: none; cursor: pointer;">Edit</button>
                    </div>
                    <canvas class="envelope-canvas" 
                            width="280" 
                            height="80" 
                            data-layer-index="${index}"
                            style="border: 1px solid #ddd; border-radius: 4px; cursor: pointer; background: #fff;">
                    </canvas>
                    <div class="envelope-values">
                        <span>A: ${layer.envelope.attack.toFixed(2)}s</span>
                        <span>D: ${layer.envelope.decay.toFixed(2)}s</span>
                        <span>S: ${(layer.envelope.sustain * 100).toFixed(0)}%</span>
                        <span>R: ${layer.envelope.release.toFixed(2)}s</span>
                    </div>
                </div>
            `;
            layerList.appendChild(layerDiv);
            
            // Set up envelope canvas after adding to DOM
            setTimeout(() => {
                this.setupEnvelopeCanvas(index);
            }, 0);
        });
        
        // Show empty state if no layers
        if (this.editor.layers.length === 0) {
            layerList.innerHTML = '<div style="text-align: center; color: #6c757d; padding: 20px;">No layers yet. Click "Add New Layer" to get started!</div>';
        }
    }
    
    setupEnvelopeCanvas(layerIndex) {
        const canvas = document.querySelector(`canvas[data-layer-index="${layerIndex}"]`);
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        const layer = this.editor.layers[layerIndex];
        
        // Draw initial envelope
        this.drawEnvelope(ctx, layer.envelope);
        
        // Set up mouse interaction
        let isDragging = false;
        let dragPhase = null; // 'attack', 'decay', 'sustain', 'release'
        
        canvas.addEventListener('mousedown', (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            // Determine which phase is being dragged
            dragPhase = this.getEnvelopePhase(x, y, canvas.width, canvas.height, layer.envelope);
            if (dragPhase) {
                isDragging = true;
                this.updateEnvelopeFromMouse(layerIndex, dragPhase, x, y, canvas.width, canvas.height);
            }
        });
        
        canvas.addEventListener('mousemove', (e) => {
            if (!isDragging || !dragPhase) return;
            
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            this.updateEnvelopeFromMouse(layerIndex, dragPhase, x, y, canvas.width, canvas.height);
        });
        
        canvas.addEventListener('mouseup', () => {
            isDragging = false;
            dragPhase = null;
        });
        
        canvas.addEventListener('mouseleave', () => {
            isDragging = false;
            dragPhase = null;
        });
    }
    
    drawEnvelope(ctx, envelope) {
        const width = ctx.canvas.width;
        const height = ctx.canvas.height;
        const padding = 10;
        const drawWidth = width - padding * 2;
        const drawHeight = height - padding * 2;
        
        // Clear canvas
        ctx.clearRect(0, 0, width, height);
        
        // Draw background grid
        ctx.strokeStyle = '#f0f0f0';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            const y = padding + (drawHeight / 4) * i;
            ctx.beginPath();
            ctx.moveTo(padding, y);
            ctx.lineTo(width - padding, y);
            ctx.stroke();
        }
        
        // Calculate time segments
        const totalTime = envelope.attack + envelope.decay + 1.0 + envelope.release; // 1.0s sustain for display
        const attackX = padding + (envelope.attack / totalTime) * drawWidth;
        const decayX = padding + ((envelope.attack + envelope.decay) / totalTime) * drawWidth;
        const sustainX = padding + ((envelope.attack + envelope.decay + 1.0) / totalTime) * drawWidth;
        const releaseX = width - padding;
        
        // Calculate Y positions
        const startY = height - padding;
        const peakY = padding;
        const sustainY = padding + (1 - envelope.sustain) * drawHeight;
        const endY = height - padding;
        
        // Draw envelope curve
        ctx.strokeStyle = '#007bff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        
        // Attack phase
        ctx.moveTo(padding, startY);
        ctx.lineTo(attackX, peakY);
        
        // Decay phase
        ctx.lineTo(decayX, sustainY);
        
        // Sustain phase
        ctx.lineTo(sustainX, sustainY);
        
        // Release phase
        ctx.lineTo(releaseX, endY);
        
        ctx.stroke();
        
        // Draw control points
        ctx.fillStyle = '#007bff';
        const pointRadius = 4;
        
        // Attack point
        ctx.beginPath();
        ctx.arc(attackX, peakY, pointRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Decay point (end of decay/start of sustain)
        ctx.beginPath();
        ctx.arc(decayX, sustainY, pointRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Sustain level point
        ctx.beginPath();
        ctx.arc(sustainX, sustainY, pointRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Release point
        ctx.beginPath();
        ctx.arc(releaseX, endY, pointRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw phase labels
        ctx.fillStyle = '#666';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('A', attackX, height - 2);
        ctx.fillText('D', decayX, height - 2);
        ctx.fillText('S', sustainX, height - 2);
        ctx.fillText('R', releaseX, height - 2);
    }
    
    getEnvelopePhase(mouseX, mouseY, canvasWidth, canvasHeight, envelope) {
        const padding = 10;
        const drawWidth = canvasWidth - padding * 2;
        const totalTime = envelope.attack + envelope.decay + 1.0 + envelope.release;
        
        const attackX = padding + (envelope.attack / totalTime) * drawWidth;
        const decayX = padding + ((envelope.attack + envelope.decay) / totalTime) * drawWidth;
        const sustainX = padding + ((envelope.attack + envelope.decay + 1.0) / totalTime) * drawWidth;
        
        const threshold = 15; // Pixel threshold for clicking near control points
        
        if (Math.abs(mouseX - attackX) < threshold) return 'attack';
        if (Math.abs(mouseX - decayX) < threshold) return 'decay';
        if (Math.abs(mouseX - sustainX) < threshold) return 'sustain';
        if (mouseX > sustainX) return 'release';
        
        return null;
    }
    
    updateEnvelopeFromMouse(layerIndex, phase, mouseX, mouseY, canvasWidth, canvasHeight) {
        const layer = this.editor.layers[layerIndex];
        const padding = 10;
        const drawHeight = canvasHeight - padding * 2;
        
        // Normalize mouse Y to 0-1 range (inverted because canvas Y increases downward)
        const normalizedY = Math.max(0, Math.min(1, 1 - (mouseY - padding) / drawHeight));
        
        switch (phase) {
            case 'attack':
                // Attack time based on X position (0.01 to 4.0 seconds)
                const attackTime = Math.max(0.01, Math.min(4.0, ((mouseX - padding) / (canvasWidth - padding * 2)) * 4.0));
                layer.envelope.attack = attackTime;
                break;
                
            case 'decay':
                // Decay time and sustain level
                const decayTime = Math.max(0.01, Math.min(4.0, ((mouseX - padding) / (canvasWidth - padding * 2)) * 4.0));
                layer.envelope.decay = decayTime;
                layer.envelope.sustain = normalizedY;
                break;
                
            case 'sustain':
                // Only sustain level (Y position)
                layer.envelope.sustain = normalizedY;
                break;
                
            case 'release':
                // Release time based on distance from sustain end
                const releaseTime = Math.max(0.01, Math.min(10.0, ((mouseX - padding) / (canvasWidth - padding * 2)) * 10.0));
                layer.envelope.release = releaseTime;
                break;
        }
        
        // Redraw envelope
        const canvas = document.querySelector(`canvas[data-layer-index="${layerIndex}"]`);
        if (canvas) {
            const ctx = canvas.getContext('2d');
            this.drawEnvelope(ctx, layer.envelope);
            
            // Update value display
            this.updateEnvelopeValues(layerIndex);
            
            // Update audio
            this.editor.updateAudio();
        }
    }
    
    updateEnvelopeValues(layerIndex) {
        const layer = this.editor.layers[layerIndex];
        const canvas = document.querySelector(`canvas[data-layer-index="${layerIndex}"]`);
        if (!canvas) return;
        
        const valuesDiv = canvas.parentNode.querySelector('.envelope-values');
        if (valuesDiv) {
            valuesDiv.innerHTML = `
                <span>A: ${layer.envelope.attack.toFixed(2)}s</span>
                <span>D: ${layer.envelope.decay.toFixed(2)}s</span>
                <span>S: ${(layer.envelope.sustain * 100).toFixed(0)}%</span>
                <span>R: ${layer.envelope.release.toFixed(2)}s</span>
            `;
        }
    }
}