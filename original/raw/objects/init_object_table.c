#include "../original.h"

// 004ed820
/* Set the bounds of both object banks and fill object_by_id */

void init_object_table(void)

{
  T_object *poVar1;
  T_object **ppoVar2;

  first_object = game_state.objects + 1;
  unit_array_ptr_end_1 = &game_state.field_0x9a920;
  unit_array_ptr_2 = game_state.objects + 1;
  unit_array_ptr_end_2 = &game_state.field_0x9a920;
  ppoVar2 = object_by_id;
  unit_array_ptr_3 = game_state.objects + 0x730;
  first_secondary_object = game_state.objects + 0x730;
  poVar1 = (T_object *)0x8e0428;
  do {
    *ppoVar2 = poVar1;
    ppoVar2 = ppoVar2 + 1;
    poVar1 = poVar1 + 1;
  } while (ppoVar2 < &unit_land_array_end);
  object_by_id[0] = (T_object *)0x0;
  return;
}
