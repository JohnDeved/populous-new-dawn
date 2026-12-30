#include "../original.h"

// 00402e70
/* Set the rest anchor to the centre of a point's cell and clear the resting slot */

void set_person_anchor(T_person *person,ushort *point)

{
  undefined4 uVar1;

  uVar1 = *(undefined4 *)point;
  person->anchor_x = (short)uVar1;
  person->anchor_y = (short)((uint)uVar1 >> 0x10);
  person->anchor_x = ((ushort)uVar1 & 0xfe00) + 0x100;
  person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
  person->resting_slot = person->resting_slot & 0xf0;
  person->resting_slot = 0;
  return;
}
