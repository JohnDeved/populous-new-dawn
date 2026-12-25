#include "../original.h"

// 004d6b10
/* Play the present animation once, freeze it for a few turns, then repeat. */

void step_paused_animation(T_person *person)

{
  byte *pbVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;

  if (person->animation_mode == 1) {
    uVar2 = person->assignment;
    if ((uVar2 & 0x10) == 0) {
      if ((person->frame == 0) && (person->frame_time == 0)) {
        person->animation_mode = 2;
        person->assignment = uVar2 | 0x10;
      }
    }
    else {
      person->render_flags = person->render_flags & 0xfffd;
      person->assignment = uVar2 & 0xffef;
      person->frame_time = 0;
      person->frame = 0;
    }
  }
  if (person->animation_mode == 2) {
    if ((person->assignment & 0x10) != 0) {
      *(byte *)&person->render_flags = (byte)person->render_flags | 2;
      person->assignment = person->assignment & 0xffef;
      person->frame_time = 0;
      person->frame = 0;
      uVar4 = cosmetic_random * 0x24a1 + 0x24df;
      uVar3 = uVar4 >> 0xd;
      cosmetic_random = uVar3 | uVar4 * 0x80000;
      person->order_phase = ((byte)uVar3 & 7) + 4;
    }
    pbVar1 = &person->order_phase;
    *pbVar1 = *pbVar1 - 1;
    if (*pbVar1 == 0) {
      person->animation_mode = 1;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    }
  }
  return;
}
