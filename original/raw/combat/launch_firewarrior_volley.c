#include "../original.h"

// 0051fbf0
/* Launch the two shots at an object or a point, set the reload time and end invisibility */

ushort launch_firewarrior_volley(T_person *person,T_object *object,uint param_3)

{
  T_object *poVar1;
  int iVar2;
  int iVar3;
  ushort uVar4;

  uVar4 = 0;
  iVar3 = 0;
  lose_invisibility((T_object *)person);
  do {
    *(int *)creation_args_top = iVar3;
    *(T_person **)&creation_args_top->field_0x4 = person;
    creation_args_top->unit_ptr = object;
    *(uint *)&creation_args_top->field_0xc = param_3;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    poVar1 = create_object(8,6,person->tribe,(T_position *)&person->x);
    if (poVar1 != (T_object *)0x0) {
      uVar4 = poVar1->id;
      poVar1 = building_at_person((T_object *)person,'\x04');
      iVar2 = firewarrior_reload;
      if (poVar1 != (T_object *)0x0) {
        iVar2 = firewarrior_reload_tower;
      }
      if ((person->flags3 & 0x80000) != 0) {
        iVar2 = iVar2 >> ((byte)bloodlust_reload_shift & 0x1f);
      }
      person->disguise = (byte)iVar2;
    }
    iVar3 = iVar3 + 1;
  } while (iVar3 < 2);
  if ((uVar4 != 0) && (person->vehicle != 0)) {
    object_by_id[person->vehicle]->field_0xa0 = 1;
  }
  return uVar4;
}
