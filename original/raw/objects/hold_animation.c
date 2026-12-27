#include "../original.h"

// 0040cbd0
/* Hold the animation at the present frame */

void hold_animation(T_object *object)

{
  ushort uVar1;

  uVar1 = object->render_flags;
  object->render_flags = uVar1 | 0x400;
  object->render_flags = uVar1 & 0xf7ff | 0x400;
  return;
}
