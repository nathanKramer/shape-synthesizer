# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a web-based Shape Synthesizer that converts geometric shapes into audio waveforms using Fourier decomposition. Users can draw closed shapes with vertices, and the application generates audio by analyzing the shape's geometry and synthesizing harmonics based on the Fourier coefficients of the shape's radius function in polar coordinates.

## How to Run

This is a client-side web application with no build process:

1. Open `index.html` in a web browser
2. The application runs entirely in the browser using vanilla JavaScript and Web Audio API

## Core Architecture

### Main Classes and Data Flow

1. **Vertex/CenterPoint**: Basic geometric primitives with rendering and hit detection
2. **Shape**: Container for vertices that can be drawn, manipulated, and analyzed
   - Supports point-in-polygon detection for shape dragging
   - Can be moved as a unit or have individual vertices manipulated
3. **Layer**: Wrapper around Shape with additive/subtractive properties
   - First layer is additive (contributes positive Fourier coefficients)
   - Additional layers are subtractive by default (contribute negative coefficients)
4. **AudioSynthesizer**: Core audio engine that performs Fourier analysis and synthesis
   - Converts shape vertices to polar coordinates relative to center point
   - Computes discrete Fourier transform on radius function
   - Combines multiple layers using coefficient summation/subtraction
   - Provides unified synthesis methods for both continuous playback and piano notes
   - Integrates with EffectsRack for post-processing audio effects
5. **EffectsRack**: Audio effects processing chain
   - Manages multiple audio effects in series
   - Supports bypass/enable for individual effects and global bypass
   - Handles audio routing between effects and synthesis output
6. **ShapeEditor**: Main controller that coordinates all subsystems
   - Manages UI, canvas rendering, audio synthesis, and effects
   - Delegates responsibilities to specialized manager classes

### Audio Synthesis Pipeline

The key innovation is converting 2D shapes to audio:
1. Shape vertices → polar coordinates (radius vs angle)
2. Discrete Fourier Transform on radius function → harmonic coefficients
3. Multiple layers combined with additive/subtractive mixing
4. Coefficients → unified synthesis methods create oscillators with stereo panning
5. Audio flows through EffectsRack (vibrato, etc.) before final output
6. Real-time Web Audio API synthesis supports both continuous playback and piano notes

### Layer System

- Each layer contains one shape and has additive/subtractive properties
- Layer combination happens at the Fourier coefficient level before audio synthesis
- Visual indicators show active layer (blue highlight) and subtractive layers (red minus sign)
- Only closed shapes with 3+ vertices contribute to audio

### Interactive Features

- **Vertex manipulation**: Click and drag individual vertices (12px click radius for forgiveness)
- **Shape dragging**: Click inside closed shapes to move entire shape
- **Shape rotation/scaling**: Ctrl+drag (rotate) or Shift+drag (scale) inside shapes
- **Waveform interaction**: Click/drag on waveform preview to show corresponding angle indicator on shape
- **Piano keyboard**: Type keys (ZXCVBNM/ASDFGHJKL/QWERTYUIOP) to play notes with shape harmonics
- **Effects controls**: Collapsible effects rack with real-time parameter adjustment
- **Real-time audio**: All modifications immediately update the synthesized audio

### Canvas and Rendering

- Main canvas (800x600) for shape editing with multiple layers
- Spectrum analyzer canvas shows real-time frequency content
- Waveform preview canvas shows one cycle of synthesized waveform
- Cursor states indicate interaction mode (crosshair/grab/move/grabbing)

## Key Implementation Details

### Fourier Analysis
- Shapes must be closed (3+ vertices) to generate audio
- Vertices sorted by angle to ensure proper polar coordinate ordering
- Up to 20 harmonics (configurable via `maxHarmonics`)
- Magnitude threshold filtering to remove insignificant coefficients

### Layer Combination Algorithm
- Coefficients with same frequency are summed (additive) or subtracted (subtractive)
- Phase relationships preserved using strongest signal's phase
- Final magnitude always positive for audio synthesis
- Debug logging available in browser console

### Mouse Interaction Priority
1. Vertex dragging (highest priority)
2. Shape dragging (if click inside closed shape)
3. Vertex creation (if shape not closed)
4. Deselection (if click outside)

## Modular Architecture

### UI Manager Pattern
The ShapeEditor delegates UI responsibilities to specialized managers:
- **CanvasRenderer**: Handles all drawing operations for shapes, layers, and visual feedback
- **InteractionHandler**: Manages mouse/keyboard input and interaction state
- **AudioVisualizer**: Renders spectrum analyzer and waveform preview canvases
- **LayerManager**: Manages layer list UI, controls, and ADSR envelope modals
- **EffectsManager**: Handles effects rack UI, collapsible controls, and effect parameter binding

### Audio Architecture
**Unified Synthesis System**: Both continuous playback (play button) and piano notes use the same synthesis pipeline:
- `createOscillatorsFromCoefficients()` - Creates oscillators with stereo panning from frequency coefficients
- `createNote()` - Scales coefficients to specific pitches for piano functionality
- `stopNote()` - Unified note cleanup with proper ADSR release

**Effects Chain**: Audio flows: `Synthesizer → EffectsRack → Analyzer → Output`
- Effects are collapsible (auto-collapse when disabled, expand when enabled)
- Global bypass and per-effect enable/disable
- Currently includes VibratoEffect (LFO-modulated delay for pitch vibrato)

### State Management
- **Layer State**: Each layer has frequency, pan, envelope (ADSR), solo/mute, additive/subtractive mode
- **Interaction State**: Active layer, selected vertex, drag states, rotation/scaling modes
- **Audio State**: Playing/stopped, active notes (piano), current coefficients, effects parameters

## Development Notes

### Adding New Effects
1. Create effect class extending the pattern in `VibratoEffect.js` (input/output nodes, enable/disable, parameters)
2. Add effect to `EffectsRack` in `EffectsManager.initializeEffects()`
3. Add UI controls to `index.html` effects-rack-content section
4. Wire up controls in `EffectsManager.setupEffectsUI()`
5. Add collapsible behavior by following the vibrato pattern

### Audio Synthesis Notes
- All synthesis goes through `AudioSynthesizer` unified methods - avoid duplicating oscillator creation
- Piano notes scale all frequencies by pitch ratio from reference frequency (220Hz)
- Layer combination happens at coefficient level before oscillator creation
- Effects are post-synthesis processing applied to final mixed audio

The application is designed for real-time interaction with immediate audio feedback, making it both a creative tool and an educational demonstration of Fourier analysis applied to geometric shapes.