export class AudioVisualizer {
    constructor(shapeEditor) {
        this.editor = shapeEditor;
        this.animationId = null;
        this.startSpectrumAnimation();
    }
    
    startSpectrumAnimation() {
        const animate = () => {
            this.drawSpectrum();
            this.drawWaveform();
            this.animationId = requestAnimationFrame(animate);
        };
        animate();
    }
    
    drawSpectrum() {
        const frequencyData = this.editor.synthesizer.getFrequencyData();
        const width = this.editor.spectrumCanvas.width;
        const height = this.editor.spectrumCanvas.height;
        
        this.editor.spectrumCtx.clearRect(0, 0, width, height);
        
        // Background
        this.editor.spectrumCtx.fillStyle = '#f8f9fa';
        this.editor.spectrumCtx.fillRect(0, 0, width, height);
        
        // Show spectrum if main synthesizer is playing OR if piano notes are active
        const hasActiveNotes = this.editor.activeNotes && this.editor.activeNotes.size > 0;
        if (!this.editor.synthesizer.isPlaying && !hasActiveNotes) {
            this.editor.spectrumCtx.fillStyle = '#666';
            this.editor.spectrumCtx.font = '12px Arial';
            this.editor.spectrumCtx.textAlign = 'center';
            this.editor.spectrumCtx.fillText('Spectrum', width / 2, height / 2);
            return;
        }
        
        // Draw frequency bars
        const barWidth = width / frequencyData.length;
        this.editor.spectrumCtx.fillStyle = '#007bff';
        
        for (let i = 0; i < frequencyData.length; i++) {
            const barHeight = (frequencyData[i] / 255) * height;
            this.editor.spectrumCtx.fillRect(
                i * barWidth,
                height - barHeight,
                barWidth - 1,
                barHeight
            );
        }
    }
    
    drawWaveform() {
        const width = this.editor.waveformCanvas.width;
        const height = this.editor.waveformCanvas.height;
        
        this.editor.waveformCtx.clearRect(0, 0, width, height);
        
        // Background
        this.editor.waveformCtx.fillStyle = '#f8f9fa';
        this.editor.waveformCtx.fillRect(0, 0, width, height);
        
        // Grid lines
        this.editor.waveformCtx.strokeStyle = '#ddd';
        this.editor.waveformCtx.lineWidth = 1;
        
        // Center line
        this.editor.waveformCtx.beginPath();
        this.editor.waveformCtx.moveTo(0, height / 2);
        this.editor.waveformCtx.lineTo(width, height / 2);
        this.editor.waveformCtx.stroke();
        
        // Quarter lines
        this.editor.waveformCtx.beginPath();
        this.editor.waveformCtx.moveTo(0, height / 4);
        this.editor.waveformCtx.lineTo(width, height / 4);
        this.editor.waveformCtx.moveTo(0, (3 * height) / 4);
        this.editor.waveformCtx.lineTo(width, (3 * height) / 4);
        this.editor.waveformCtx.stroke();
        
        if (!this.editor.currentCoefficients || this.editor.currentCoefficients.length === 0) {
            this.editor.waveformCtx.fillStyle = '#666';
            this.editor.waveformCtx.font = '12px Arial';
            this.editor.waveformCtx.textAlign = 'center';
            this.editor.waveformCtx.fillText('Waveform', width / 2, height / 2 - 10);
            return;
        }
        
        // Generate and draw waveform
        const waveform = this.editor.synthesizer.generateWaveform(this.editor.currentCoefficients, width);
        
        this.editor.waveformCtx.strokeStyle = '#007bff';
        this.editor.waveformCtx.lineWidth = 2;
        this.editor.waveformCtx.beginPath();
        
        for (let i = 0; i < waveform.length; i++) {
            const x = i;
            const y = height / 2 + (waveform[i] * height / 2 * 0.8); // Scale to 80% of canvas height
            
            if (i === 0) {
                this.editor.waveformCtx.moveTo(x, y);
            } else {
                this.editor.waveformCtx.lineTo(x, y);
            }
        }
        
        this.editor.waveformCtx.stroke();
        
        // Draw click indicator on waveform
        if (this.editor.selectedAngle !== null) {
            const clickX = (this.editor.selectedAngle / (2 * Math.PI)) * width;
            
            this.editor.waveformCtx.strokeStyle = '#ff6b6b';
            this.editor.waveformCtx.lineWidth = 2;
            this.editor.waveformCtx.setLineDash([3, 3]);
            this.editor.waveformCtx.beginPath();
            this.editor.waveformCtx.moveTo(clickX, 0);
            this.editor.waveformCtx.lineTo(clickX, height);
            this.editor.waveformCtx.stroke();
            this.editor.waveformCtx.setLineDash([]);
        }
    }
}