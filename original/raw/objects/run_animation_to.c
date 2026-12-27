#include "../original.h"

// 0040cbb0
/* Let the morph run on until the given frame, then hold it there */

void run_animation_to(T_object *object,byte frame)

{
  ushort uVar1;
  ushort uVar2;

  uVar1 = object->render_flags;
  object->field_0x70 = frame;
  uVar2 = uVar1 | 0x400;
  object->render_flags = uVar2;
  object->render_flags = CONCAT11((char)(uVar2 >> 8),(char)uVar1) | 0x800;
  return;
}
