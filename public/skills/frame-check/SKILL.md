---
name: frame-check
description: Score an image, video frame or game screenshot on five points (thumbnail readability, light, colour, shadows, depth) and reject weak ones. Use before a frame goes into a video, a generated image is accepted, or a game scene, interior or render is called done.
---

# Frame check

Look at the actual picture. Never score from the prompt or the scene file. If you cannot see the frame, say so and give no score.

## The five checks, each 1 to 5

1. **Readable small.** Shrink it to about 320 px wide. Can you tell what is happening? Detail is fine as long as it does not pull the eye off the main subject.
2. **Light.** Can you point to where the light comes from? One key light on the subject; the rest falls into deeper, less saturated tones or greys.
3. **Colour.** Only about 10 to 15% of the frame is loud, and it sits on the subject.
4. **Shadows.** Not flat, not pure black: things are still visible inside them. Adjust to the mood the frame is meant to have.
5. **Depth.** A clear foreground, midground and background. Haze can strengthen it.

Score guide: 5 works at once; 4 works, small fault; 3 works but you have to look for it; 2 mostly fails; 1 absent.

## Pass rule
**Every check must be 4 or more.** One 3 rejects the frame.

## Report
| Check | Score | What you see | Fix |
|---|---|---|---|

End with PASS or REJECT. For a rejected frame give one change per failed check, in words that can go straight into the next prompt or the next Blender edit ("add a warm key light from the left window"), saying what to keep. Then regenerate and score again. After three failed rounds, stop and show the user the best attempt with its scores.

## Where it applies
- AI video: check the start frame, end frame and a few middle frames of every clip.
- Game scenes and interiors: check renders from player eye height, with `blender-game-buildings`.
