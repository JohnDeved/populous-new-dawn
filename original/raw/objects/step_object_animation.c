#include "../original.h"

// 004ee7b0
/* Advance one object's animation */

void step_object_animation(T_object *object)

{
  short sVar1;
  int iVar2;
  byte bVar3;
  ushort uVar4;
  ushort uVar5;

  bVar3 = object->draw_type;
  uVar5 = object->sprite;
  if ((uVar5 != 0x650) && ((object->render_flags & 2) == 0)) {
    switch(draw_types[bVar3].mode) {
    case 1:
      if ((object->visit_stamp == frame_counter) || ((object->flags3 & 0x40000) == 0)) {
        uVar4 = (short)draw_types[bVar3].step + object->frame_time;
        object->frame_time = uVar4;
        iVar2 = draw_types[bVar3].frame_count * 4;
        if (iVar2 <= (int)(uint)uVar4) {
          object->frame_time = uVar4 - (short)iVar2;
          switch(uVar5) {
          case 1099:
          case 0x454:
          case 0x49c:
          case 0x4aa:
          case 0x4d8:
          case 0x4f0:
          case 0x518:
            object->sprite = 0x650;
            return;
          }
        }
      }
      break;
    case 2:
      if ((object->visit_stamp == frame_counter) || ((object->flags3 & 0x40000) == 0)) {
        if (object->frame_time == 0) {
          object->frame_time = (short)draw_types[bVar3].step;
          bVar3 = object->frame + 1;
          object->frame = bVar3;
          if (animation_directions[(short)uVar5].frame_count <= bVar3) {
            object->frame = 0;
          }
        }
        else {
          object->frame_time = object->frame_time + -1;
        }
        switch(uVar5) {
        case 0:
        case 0x28:
        case 0x48:
        case 0xd8:
          if (((PART(level_flags_2,2,1) & 1) == 0) && (((byte)level_flags & 8) == 0)) {
            add_footprints(object);
            return;
          }
        }
      }
      break;
    case 3:
      uVar5 = (short)draw_types[bVar3].step + object->frame_time;
      object->frame_time = uVar5;
      iVar2 = object->morph * 10;
      if ((char)model_sequences[iVar2 + 8] * 4 <= (int)(uint)uVar5) {
        object->frame_time = 0;
      }
      object->sprite = (ushort)model_sequences[iVar2 + (uint)((ushort)object->frame_time >> 2)];
      return;
    case 4:
      if ((object->render_flags & 0x1000) == 0) {
        iVar2 = is_animation_held(object);
        if ((iVar2 == 0) &&
           (((object->visit_stamp == frame_counter || ((object->flags3 & 0x40000) == 0)) &&
            (uVar5 = (short)draw_types[bVar3].step + object->frame_time, object->frame_time = uVar5,
            (uint)*(ushort *)
                   (object->morph * 0x170 + 0x87ccae +
                   *(int *)&morphs[object->morph * 4].field_0x4 * 10) * 4 + 4 <= (uint)uVar5))))
        {
          object->frame_time = 0;
        }
      }
      else {
        sVar1 = (short)draw_types[bVar3].step + *(short *)&object->field_0x72;
        *(short *)&object->field_0x72 = sVar1;
        if ((int)((uint)(byte)object->field_0x71 * 4) <= (int)sVar1) {
          hold_animation(object);
          return;
        }
      }
    }
  }
  return;
}
