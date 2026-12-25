#include "../original.h"

// 0050b630
/* Default blast wave: 3 turns, radius 2, 4, 5 */

void init_blast_wave(T_object *object)

{
  byte bVar1;
  int iVar2;

  iVar2 = calc_point_height(object->x,object->y);
  object->flags4 = object->flags4 & 0xfffffbff;
  object->height = (short)iVar2;
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 1;
    init_object_state(object);
  }
  bVar1 = PART(load_level_flags,3,1) & 4;
  *(undefined4 *)&object->field_0x68 = 3;
  *(undefined2 *)&object->field_0x70 = 2;
  if (bVar1 == 0) {
    object->field_0x7b = 1;
    object->field_0x7d = 0;
    *(undefined4 *)&object->field_0x6c = 0x500;
    *(undefined2 *)&object->field_0x72 = 5;
    *(undefined2 *)&object->draw_stage = 0x62;
    *(undefined2 *)&object->field_0x74 = 0x8c;
    *(undefined2 *)&object->field_0x76 = 2;
  }
  else {
    object->field_0x7b = 1;
    object->field_0x7d = 0;
    *(undefined4 *)&object->field_0x6c = 0x200;
    *(undefined2 *)&object->draw_stage = 0x1e;
    *(undefined2 *)&object->field_0x74 = 0x8c;
    *(undefined2 *)&object->field_0x72 = 2;
    *(undefined2 *)&object->field_0x76 = 2;
  }
  play_sound(object,0xa1,0);
  return;
}
