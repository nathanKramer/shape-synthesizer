export class InteractionHandler {
    constructor(shapeEditor) {
        this.editor = shapeEditor;
        this.setupEventListeners();
        this.setupPianoKeyListeners();
    }
    
    setupEventListeners() {
        this.editor.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.editor.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.editor.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.editor.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        
        this.editor.waveformCanvas.addEventListener('mousedown', (e) => this.handleWaveformMouseDown(e));
        this.editor.waveformCanvas.addEventListener('mousemove', (e) => this.handleWaveformMouseMove(e));
        this.editor.waveformCanvas.addEventListener('mouseup', (e) => this.handleWaveformMouseUp(e));
        this.editor.waveformCanvas.addEventListener('mouseleave', (e) => this.handleWaveformMouseLeave(e));
        
        // Piano keyboard event listeners
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
    }
    
    getMousePos(e) {
        const rect = this.editor.canvas.getBoundingClientRect();
        const scaleX = this.editor.canvas.width / rect.width;
        const scaleY = this.editor.canvas.height / rect.height;
        
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }
    
    handleMouseDown(e) {
        const pos = this.getMousePos(e);
        const activeLayer = this.editor.getActiveLayer();
        if (!activeLayer) return;
        
        const vertex = activeLayer.shape.getVertexAt(pos.x, pos.y);
        const edge = !vertex ? activeLayer.shape.getEdgeAt(pos.x, pos.y) : null; // Only check edge if not on vertex
        const isCtrlPressed = e.ctrlKey || e.metaKey; // Support both Ctrl and Cmd
        const isShiftPressed = e.shiftKey;
        const isAltPressed = e.altKey;
        
        if (vertex) {
            // Clicking on a vertex - start vertex dragging
            activeLayer.shape.deselectAll();
            vertex.selected = true;
            vertex.dragging = true;
            this.editor.draggedVertex = vertex;
            this.editor.selectedVertex = vertex;
            this.editor.draggedShape = null;
            this.editor.draggedEdge = null;
            this.editor.isRotating = false;
            this.editor.isResizing = false;
        } else if (edge && !isAltPressed) {
            // Clicking on an edge - start edge dragging
            activeLayer.shape.deselectAll();
            this.editor.selectedVertex = null;
            this.editor.draggedVertex = null;
            this.editor.draggedShape = null;
            this.editor.draggedEdge = edge;
            this.editor.lastMousePos = pos;
            this.editor.isRotating = false;
            this.editor.isResizing = false;
            console.log(`Started dragging edge ${edge.index}`);
        } else if (activeLayer.shape.isPointInside(pos.x, pos.y)) {
            // Clicking inside the shape
            activeLayer.shape.deselectAll();
            this.editor.selectedVertex = null;
            this.editor.draggedVertex = null;
            this.editor.draggedShape = activeLayer;
            this.editor.lastMousePos = pos;
            
            if (isCtrlPressed) {
                // Control + drag = rotation mode
                this.editor.isRotating = true;
                this.editor.isResizing = false;
                this.editor.rotationCenter = activeLayer.shape.centerPoint;
            } else if (isShiftPressed) {
                // Shift + drag = resize mode
                this.editor.isResizing = true;
                this.editor.isRotating = false;
                this.editor.rotationCenter = activeLayer.shape.centerPoint;
                // Calculate initial distance from center
                if (this.editor.rotationCenter) {
                    const dx = pos.x - this.editor.rotationCenter.x;
                    const dy = pos.y - this.editor.rotationCenter.y;
                    this.editor.initialDistance = Math.sqrt(dx * dx + dy * dy);
                }
            } else {
                // Normal drag = move mode
                this.editor.isRotating = false;
                this.editor.isResizing = false;
            }
        } else {
            // Clicking outside - add vertex, insert vertex, or deselect
            activeLayer.shape.deselectAll();
            this.editor.selectedVertex = null;
            this.editor.draggedVertex = null;
            this.editor.draggedShape = null;
            this.editor.isRotating = false;
            
            if (isAltPressed && activeLayer.shape.closed) {
                // Alt + click on a closed shape - insert vertex on nearest edge
                const newVertex = activeLayer.shape.insertVertexOnEdge(pos.x, pos.y);
                if (newVertex) {
                    newVertex.selected = true;
                    this.editor.selectedVertex = newVertex;
                    this.editor.updateAudio();
                    console.log('Inserted new vertex on edge');
                }
            } else if (!activeLayer.shape.closed) {
                // Normal click on open shape - add vertex to end
                const newVertex = activeLayer.shape.addVertex(pos.x, pos.y);
                this.editor.updateAudio();
                console.log('Added vertex to open shape');
            }
        }
        
        this.editor.updateUI();
        this.editor.draw();
    }
    
    handleMouseMove(e) {
        const pos = this.getMousePos(e);
        const isCtrlPressed = e.ctrlKey || e.metaKey;
        const isShiftPressed = e.shiftKey;
        
        if (this.editor.draggedVertex) {
            // Dragging a vertex
            this.editor.canvas.style.cursor = 'grabbing';
            this.editor.draggedVertex.moveTo(pos.x, pos.y);
            this.editor.updateAudio();
            this.editor.draw();
        } else if (this.editor.draggedEdge && this.editor.lastMousePos) {
            // Dragging an edge - move both vertices that define the edge
            this.editor.canvas.style.cursor = 'grabbing';
            const deltaX = pos.x - this.editor.lastMousePos.x;
            const deltaY = pos.y - this.editor.lastMousePos.y;
            
            // Move both vertices of the edge
            this.editor.draggedEdge.vertex1.x += deltaX;
            this.editor.draggedEdge.vertex1.y += deltaY;
            this.editor.draggedEdge.vertex2.x += deltaX;
            this.editor.draggedEdge.vertex2.y += deltaY;
            
            this.editor.lastMousePos = pos;
            this.editor.updateAudio();
            this.editor.draw();
        } else if (this.editor.draggedShape && this.editor.lastMousePos) {
            if (this.editor.isRotating && this.editor.rotationCenter) {
                // Rotating the shape
                this.editor.canvas.style.cursor = 'grabbing';
                
                // Calculate rotation angle based on mouse movement
                const centerX = this.editor.rotationCenter.x;
                const centerY = this.editor.rotationCenter.y;
                
                // Calculate angles from center to old and new mouse positions
                const oldAngle = Math.atan2(this.editor.lastMousePos.y - centerY, this.editor.lastMousePos.x - centerX);
                const newAngle = Math.atan2(pos.y - centerY, pos.x - centerX);
                
                // Calculate rotation delta
                let rotationDelta = newAngle - oldAngle;
                
                // Normalize angle to avoid large jumps
                if (rotationDelta > Math.PI) rotationDelta -= 2 * Math.PI;
                if (rotationDelta < -Math.PI) rotationDelta += 2 * Math.PI;
                
                // Apply rotation
                this.editor.draggedShape.shape.rotateShape(rotationDelta, this.editor.rotationCenter);
                this.editor.lastMousePos = pos;
                this.editor.updateAudio();
                this.editor.draw();
            } else if (this.editor.isResizing && this.editor.rotationCenter && this.editor.initialDistance) {
                // Resizing the shape
                this.editor.canvas.style.cursor = 'nw-resize';
                
                // Calculate current distance from center
                const centerX = this.editor.rotationCenter.x;
                const centerY = this.editor.rotationCenter.y;
                const dx = pos.x - centerX;
                const dy = pos.y - centerY;
                const currentDistance = Math.sqrt(dx * dx + dy * dy);
                
                // Calculate scale factor (with minimum to prevent inversion)
                const scaleFactor = Math.max(0.1, currentDistance / this.editor.initialDistance);
                
                // Apply scaling relative to the last frame
                const lastDx = this.editor.lastMousePos.x - centerX;
                const lastDy = this.editor.lastMousePos.y - centerY;
                const lastDistance = Math.sqrt(lastDx * lastDx + lastDy * lastDy);
                const deltaScale = currentDistance / lastDistance;
                
                this.editor.draggedShape.shape.scaleShape(deltaScale, this.editor.rotationCenter);
                this.editor.lastMousePos = pos;
                this.editor.updateAudio();
                this.editor.draw();
            } else {
                // Moving the shape
                this.editor.canvas.style.cursor = 'grabbing';
                const deltaX = pos.x - this.editor.lastMousePos.x;
                const deltaY = pos.y - this.editor.lastMousePos.y;
                
                this.editor.draggedShape.shape.moveShape(deltaX, deltaY);
                this.editor.lastMousePos = pos;
                this.editor.updateAudio();
                this.editor.draw();
            }
        } else {
            // Update cursor based on hover state
            const activeLayer = this.editor.getActiveLayer();
            if (activeLayer) {
                const vertex = activeLayer.shape.getVertexAt(pos.x, pos.y);
                const edge = !vertex ? activeLayer.shape.getEdgeAt(pos.x, pos.y) : null;
                const isCtrlPressed = e.ctrlKey || e.metaKey;
                const isShiftPressed = e.shiftKey;
                const isAltPressed = e.altKey;
                
                if (vertex) {
                    this.editor.canvas.style.cursor = 'grab';
                } else if (edge && !isAltPressed) {
                    // Hovering over an edge - show edge drag cursor
                    this.editor.canvas.style.cursor = 'move';
                } else if (isAltPressed && activeLayer.shape.closed) {
                    // Alt key pressed - show vertex insertion cursor
                    this.editor.canvas.style.cursor = 'copy';
                } else if (activeLayer.shape.isPointInside(pos.x, pos.y)) {
                    // Show different cursor for different interaction modes
                    if (isCtrlPressed) {
                        this.editor.canvas.style.cursor = 'alias'; // Rotation
                    } else if (isShiftPressed) {
                        this.editor.canvas.style.cursor = 'nw-resize'; // Resize
                    } else {
                        this.editor.canvas.style.cursor = 'move'; // Move
                    }
                } else {
                    this.editor.canvas.style.cursor = 'crosshair';
                }
            }
        }
    }
    
    handleMouseUp(e) {
        if (this.editor.draggedVertex) {
            this.editor.draggedVertex.dragging = false;
            this.editor.draggedVertex = null;
        }
        
        if (this.editor.draggedShape) {
            this.editor.draggedShape = null;
            this.editor.lastMousePos = null;
            this.editor.isRotating = false;
            this.editor.isResizing = false;
            this.editor.rotationCenter = null;
            this.editor.initialDistance = null;
        }
        
        if (this.editor.draggedEdge) {
            this.editor.draggedEdge = null;
            this.editor.lastMousePos = null;
        }
        
        // Reset cursor
        this.editor.canvas.style.cursor = 'crosshair';
    }
    
    handleWaveformMouseDown(e) {
        this.editor.isDraggingWaveform = true;
        this.updateWaveformIndicator(e);
    }
    
    handleWaveformMouseMove(e) {
        if (this.editor.isDraggingWaveform) {
            this.updateWaveformIndicator(e);
        }
    }
    
    handleWaveformMouseUp(e) {
        this.editor.isDraggingWaveform = false;
    }
    
    handleWaveformMouseLeave(e) {
        this.editor.isDraggingWaveform = false;
    }
    
    updateWaveformIndicator(e) {
        const rect = this.editor.waveformCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const width = this.editor.waveformCanvas.width;
        
        // Clamp x to canvas bounds
        const clampedX = Math.max(0, Math.min(x, width));
        
        // Convert X position to angle (0 to 2π)
        const normalizedX = clampedX / width;
        this.editor.selectedAngle = normalizedX * 2 * Math.PI;
        
        this.editor.draw(); // Redraw to show the indicator
    }
    
    handleKeyDown(e) {
        console.log('Key down event:', e.key, 'Target:', e.target.tagName);
        
        // Handle Tab key for layer cycling (allow on any element)
        if (e.key === 'Tab') {
            e.preventDefault();
            if (e.shiftKey) {
                this.editor.cycleToPreviousLayer();
            } else {
                this.editor.cycleToNextLayer();
            }
            return;
        }

        if (e.key === 'Backspace') {
            this.editor.deleteVertex();
        }
        
        // Prevent triggering on input fields for other keys
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            console.log('Ignoring key press on input field');
            return;
        }
        
        const key = e.key.toLowerCase();
        const noteInfo = this.editor.keyToNoteMap[key];
        
        console.log('Processing key:', key, 'Note info:', noteInfo, 'Already active:', this.editor.activeNotes.has(key));
        
        if (noteInfo && !this.editor.activeNotes.has(key)) {
            console.log('Playing note:', noteInfo);
            e.preventDefault();
            this.editor.playNote(noteInfo, key).catch(err => console.error('Error playing note:', err));
        } else if (!noteInfo) {
            console.log('No note mapping for key:', key);
        }
    }
    
    handleKeyUp(e) {
        // Prevent triggering on input fields
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }
        
        const key = e.key.toLowerCase();
        
        if (this.editor.activeNotes.has(key)) {
            e.preventDefault();
            this.editor.stopNote(key);
        }
    }
    
    setupPianoKeyListeners() {
        const pianoKeys = document.querySelectorAll('.piano-key');
        
        pianoKeys.forEach(keyElement => {
            const key = keyElement.dataset.key;
            
            // Mouse events for visual piano
            keyElement.addEventListener('mousedown', (e) => {
                e.preventDefault();
                const noteInfo = this.editor.keyToNoteMap[key];
                if (noteInfo && !this.editor.activeNotes.has(key)) {
                    this.editor.playNote(noteInfo, key).catch(err => console.error('Error playing note:', err));
                }
            });
            
            keyElement.addEventListener('mouseup', (e) => {
                e.preventDefault();
                if (this.editor.activeNotes.has(key)) {
                    this.editor.stopNote(key);
                }
            });
            
            keyElement.addEventListener('mouseleave', (e) => {
                if (this.editor.activeNotes.has(key)) {
                    this.editor.stopNote(key);
                }
            });
        });
    }
}