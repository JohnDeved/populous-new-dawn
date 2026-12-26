#include "../original.h"

// 00463cb0
/* Life timer: refill, break down, find stranded and grounded vehicles */

void age_vehicle(T_object *param_1)

{
  ushort uVar1;
  char cVar2;
  short sVar3;
  undefined2 local_2;

  if (*(short *)&param_1->field_0x98 != 0) {
    sVar3 = *(short *)&param_1->field_0x98 + -1;
    uVar1 = unit_type_array_vehicle[param_1->model].flags;
    *(short *)&param_1->field_0x98 = sVar3;
    if (sVar3 < 1) {
      if (param_1->state == 8) {
        *(uint *)&param_1->field_0x92 = *(uint *)&param_1->field_0x92 | 0x400000;
      }
      if ((uVar1 & 1) == 0) {
        if ((param_1->flags2 & 0x100000) == 0) {
          empty_unit_function(param_1);
          param_1->state = 5;
          init_object_state(param_1);
          return;
        }
      }
      else if ((param_1->flags2 & 0x100000) == 0) {
        empty_unit_function(param_1);
        param_1->state = 6;
        init_object_state(param_1);
        return;
      }
    }
    else {
      if ((param_1->speed != 0) || (param_1->field_0x9e != '\0')) {
        *(short *)&param_1->field_0x98 = (short)unit_type_array_vehicle[param_1->model].life;
      }
      if ((*(uint *)&param_1->field_0x92 & 0x20000) == 0) {
        if (((param_1->counter & 0x3f) == 0) || ((param_1->flags2 & 0x2004) != 0)) {
          *(uint *)&param_1->field_0x92 = *(uint *)&param_1->field_0x92 | 0x4000;
        }
        if (((((param_1->field_0x93 & 0x40) != 0) && (param_1->state != 7)) && (param_1->state != 8)
            ) && (((param_1->field_0x9e == '\0' &&
                   (cVar2 = vehicle_boardable(param_1), cVar2 == '\0')) &&
                  ((param_1->flags2 & 0x100000) == 0)))) {
          empty_unit_function(param_1);
          param_1->state = 7;
          init_object_state(param_1);
        }
        if ((((param_1->flags2 & 0x2004) != 0) || ((param_1->counter & 0xf) == 0)) &&
           (((uVar1 & 1) == 0 &&
            (((param_1->state != 8 &&
              (local_2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8)),
              (terrain_categories
               [(&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf
               ].kind & 1) != 0)) && ((param_1->flags2 & 0x100000) == 0)))))) {
          empty_unit_function(param_1);
          param_1->state = 8;
          init_object_state(param_1);
        }
      }
    }
  }
  return;
}
