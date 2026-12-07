# Function audit P63: ground and overview camera arithmetic

Exact base `a1cf0629968638ba0ed17ad436781977240e293d`, app tree `013f44646219ec77e48c571316060fea56bb007e`. Original PE SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. Original evidence is static. No application changes were made.

## 00417b70: signed nonzero heading step and final target snap

Original frame call `004a4b8d` runs after view configuration. For a nonzero increment the function decrements the countdown, adds a signed increment modulo 0x800 on non-final ticks, and writes the exact target at the end. Zero increment is excluded: the original cancels immediately, while the port can reach a final snap.

In the exact port, the real zoom-out action passes from bird's-eye preset 2 through the overview transition to ground preset 4. The CPU fixture ran the actual camera-stepping code for 36,234 ticks across 2,013 start headings with positive and negative signed increments. Logical heading and the minimap bearing matched the step and final target. The test read the increment chosen by the port and used a north target. These monotonically shortest paths do not exercise an intermediate 0/2047 boundary. The scope excludes native increment choice, timer cadence, dirty bits, mounted input and pixels.

## 0041ef30: additive overview logical center

In overview, the original caller at `004425c4` or `0044266a` supplies axis deltas. The called leaf reads the current texture center, adds independent x and y offsets and passes the result to the setter. This is the center update, not key interpretation/decay (004424b0) or mouse drag/glide (0042d240).

The actual port `updateCameraMotion` was observed in a controlled CPU scene for 2,448 cases (12 by 12 origins, 17 input masks). This covers both directions, axes and diagonal motion, normal and fast movement, and no-input controls. East from x=65535 advances logical x to 65855 while packed x goes to 319. West from x=0 advances logical x to -320 while packed x goes to 65216. No input preserves x=65535 in both. The logical bearing is held at nonzero 683. Independent replay checked separate packed expectations for all cases. This demonstrates additive logical center accumulation only, not the native texture setter’s internal storage, rendering/cache or keyboard DOM.
