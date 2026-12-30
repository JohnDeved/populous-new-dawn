#include "../original.h"

// 004e3300
/* Put idle people in an area into state 35 */

void make_people_look_up(undefined4 param_1,undefined2 *param_2,int param_3)

{
  int iVar1;
  T_object *object;
  int iVar2;
  char local_c;
  char cStack_b;
  undefined2 local_a;
  ushort local_8;

  local_8 = CONCAT11((char)((ushort)param_2[1] >> 8),(char)((ushort)*param_2 >> 8)) & 0xfefe;
  local_c = (char)local_8;
  cStack_b = (char)(local_8 >> 8);
  cStack_b = cStack_b + (char)param_3 * -2;
  for (iVar1 = param_3 * 2; local_a = CONCAT11(cStack_b,local_c + (char)param_3 * -2),
      iVar2 = param_3 * 2, iVar1 != 0; iVar1 = iVar1 + -1) {
    for (; iVar2 != 0; iVar2 = iVar2 + -1) {
      for (object = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
          object != (T_object *)0x0; object = object_by_id[object->cell_next]) {
        if (((object->class == 1) && ((*(uint *)&person_state_types[object->state].flags & 8) != 0))
           && ((object->flags2 & 0x100000) == 0)) {
          object->field_0x7d = object->state;
          empty_unit_function(object);
          object->state = 0x23;
          init_object_state(object);
        }
      }
      local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
    }
    cStack_b = PART(local_a,1,1) + '\x02';
  }
  return;
}
