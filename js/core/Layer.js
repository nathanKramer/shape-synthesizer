import { Shape } from './Shape.js';

export class Layer {
    constructor(id, name = `Layer ${id}`) {
        this.id = id;
        this.name = name;
        this.shape = new Shape();
        this.isSubtractive = true; // Default to subtractive
        this.isVisible = true;
        this.isActive = false;
        this.opacity = 1.0;
        this.frequency = 220; // Base frequency in Hz (A3 note)
        this.pan = 0; // Pan position (-1 = left, 0 = center, 1 = right)
        
        // ADSR Envelope parameters (in seconds)
        this.envelope = {
            attack: 0.1,   // Attack time (0.01 - 2.0 seconds)
            decay: 0.2,    // Decay time (0.01 - 2.0 seconds)
            sustain: 0.7,  // Sustain level (0.0 - 1.0)
            release: 0.5   // Release time (0.01 - 5.0 seconds)
        };
    }
    
    draw(ctx, selectedAngle = null, isDragging = false, isRotating = false, isResizing = false) {
        if (!this.isVisible) return;
        
        ctx.save();
        ctx.globalAlpha = this.opacity * (this.isActive ? 1.0 : 0.3);
        
        // Add visual feedback based on interaction mode
        if (isDragging) {
            if (isRotating) {
                ctx.shadowColor = '#ff9800'; // Orange for rotation
                ctx.shadowBlur = 15;
            } else if (isResizing) {
                ctx.shadowColor = '#9c27b0'; // Purple for resizing
                ctx.shadowBlur = 12;
            } else {
                ctx.shadowColor = '#4caf50'; // Green for moving
                ctx.shadowBlur = 10;
            }
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 2;
        }
        
        this.shape.draw(ctx, selectedAngle);
        ctx.restore();
        
        // Draw rotation center indicator when rotating
        if (isRotating && this.shape.centerPoint) {
            this.drawRotationIndicator(ctx);
        }
        
        // Draw layer indicator
        if (this.isActive) {
            this.drawActiveIndicator(ctx);
        }
        
        // Draw subtractive indicator
        if (this.isSubtractive && this.shape.closed) {
            this.drawSubtractiveIndicator(ctx);
        }
    }
    
    drawRotationIndicator(ctx) {
        if (!this.shape.centerPoint) return;
        
        const centerX = this.shape.centerPoint.x;
        const centerY = this.shape.centerPoint.y;
        
        ctx.save();
        ctx.strokeStyle = '#ff9800';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        
        // Draw rotation circles around center
        ctx.beginPath();
        ctx.arc(centerX, centerY, 20, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, 35, 0, Math.PI * 2);
        ctx.stroke();
        
        // Draw rotation arrows
        ctx.setLineDash([]);
        ctx.fillStyle = '#ff9800';
        
        // Small arrow indicators
        const arrowSize = 6;
        for (let i = 0; i < 4; i++) {
            const angle = (i * Math.PI) / 2 + Math.PI / 4;
            const radius = 27;
            const x = centerX + Math.cos(angle) * radius;
            const y = centerY + Math.sin(angle) * radius;
            
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle + Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(-arrowSize/2, -arrowSize);
            ctx.lineTo(arrowSize/2, -arrowSize);
            ctx.lineTo(0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        
        ctx.restore();
    }
    
    drawActiveIndicator(ctx) {
        // Draw a small indicator in the corner to show active layer
        ctx.save();
        ctx.fillStyle = '#4caf50';
        ctx.font = '12px Arial';
        ctx.fillText(`Active: ${this.name}`, 10, 25);
        ctx.restore();
    }
    
    drawSubtractiveIndicator(ctx) {
        if (!this.shape.centerPoint || this.shape.vertices.length < 3) return;
        
        // Draw a minus sign near the center to indicate subtraction
        const centerX = this.shape.centerPoint.x;
        const centerY = this.shape.centerPoint.y;
        
        ctx.save();
        ctx.strokeStyle = '#ff4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centerX - 8, centerY);
        ctx.lineTo(centerX + 8, centerY);
        ctx.stroke();
        ctx.restore();
    }
    
    clear() {
        this.shape.clear();
    }
    
    createCircle(centerX, centerY, radius) {
        this.shape.createCircle(centerX, centerY, radius);
    }
    
    createSquare(centerX, centerY, size) {
        this.shape.createSquare(centerX, centerY, size);
    }
    
    createTriangle(centerX, centerY, radius) {
        this.shape.createTriangle(centerX, centerY, radius);
    }
}