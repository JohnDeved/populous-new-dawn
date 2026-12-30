#include "../original.h"

// 00448200
/* Set a creature's animation by model and whether it stands, moves or is in the air */

void set_creature_animation(T_object *object)

{
  short sVar1;
  byte bVar2;
  int iVar3;

  iVar3 = 1;
  bVar2 = object->model;
  if ((bVar2 != 7) && (bVar2 != 4)) {
    if ((object->flags2 & 0x80000) == 0) {
      switch(object->state) {
      case 1:
      case 4:
      case 5:
      case 7:
      case 0xc:
      case 0x17:
        iVar3 = 0;
      }
    }
    else {
      iVar3 = 2;
    }
    sVar1 = person_animation_rows[(uint)bVar2 + iVar3 * 8 + 0xfc];
    if (sVar1 != -1) {
      set_object_model(&object->sprite,(byte)person_animations[sVar1 * 2 + 1],
                       person_animations[sVar1 * 2]);
      bVar2 = object->counter & 3;
      object->frame = bVar2;
      if (animation_directions[(short)object->sprite].frame_count <= bVar2) {
        object->frame = 0;
      }
    }
  }
  return;
}
