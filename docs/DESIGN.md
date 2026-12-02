# Chispa Agent: look and motion rules

These rules come from the mockup in `mockups/index.html`. The mockup is the reference for the abstract skin.

## Screen

The screen has three parts, in this sequence from top to bottom (9:16) :

1. **Goal.** One sentence that the creator writes, and a row of step segments with the text "Step N of M".
2. **Avatar.** The spark, its agent name, and one object in a round disc at the lower right.
3. **Caption.** A maximum of one caption. The caption height is 4.6% of the screen height (the minimum is 4%).

In the 16:9 layout, the avatar is on the left and the caption is on the right.

## Constellation (more than one agent)

- The lead agent is the largest chispa, near the centre. Each helper is a smaller chispa around it (about half the size).
- A dotted line joins each helper to the agent that started it.
- A light moves along the line when work goes to a helper, and moves back when the helper is done.
- One agent is in focus. It has a dashed ring, full brightness, its label, and the caption. The caption shows its name in small text above.
- The other chispas are dimmer and show only their object.
- A maximum of 4 chispas show with detail. More agents show as small stars with a count ("+2 helpers").
- A helper that is done stays in its position with the check mark.

## Colours and type

| Token | Value | Function |
|---|---|---|
| night | `#0B0F14` | Background |
| cream | `#E9E3D7` | Text, object disc |
| dust | `#A79F92` | Secondary text |
| amber | `#EB8F2C` | The spark (usual colour) |
| sky | `#5FA8D3` | Waits for a person |
| magenta | `#B0367F` | Setback |
| leaf | `#8CC56B` | Success, done |

The colours are from the MindGap design system (theme `hybrid-mezcal-bright`).
Captions use Bricolage Grotesque. Small text uses Figtree. Both have the SIL Open Font License.

## States

Colour is never the only signal (REN-7). Each state has a different shape, motion, or object.

| State | Eyes | Motion | Object | Colour |
|---|---|---|---|---|
| Idle | Closed | Slow breath, dim | None | Brown |
| Thinks | Look up | Fast orbits, three thought dots | None | Amber |
| Acts | Look at the object | Leans to the object | One for each action | Amber |
| Speaks | Open, mouth moves | Soft float | None | Amber |
| Waits for a person | Look at the viewer | Still, rings go out | Raised hand | Sky |
| Success | Happy arcs, smile | Hop, rays turn | None | Leaf |
| Setback | Worried, small frown | Droop to one side, orbits stop | Try-again arrow | Magenta |
| Done | Happy arcs, smile | Slow breath, rays stay | Check mark | Leaf |

## Objects

Book (read), magnifier (look), globe (browse), pencil (write), gears (run), checklist (check), small spark (delegate),
map (plan), raised hand (ask_human), toolbox (tool). Each object is a line icon in a cream disc.

## Rules for a new skin

- The skin must be clear at half size, because helpers in a constellation are small.

- Supply all eight states.
- Keep the eyes or an equivalent part that shows where the attention is.
- Keep one object at a time.
- Do not make the character look like a real person.
