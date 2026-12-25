#include "../original.h"

// 00406e90
/* Give a building its damaged look and make sure it has a plan */

void show_damaged_building(T_building *building)

{
  T_object *poVar1;
  T_object *poVar2;

  if (building->model != 10) {
    set_object_model(&building->sprite,10,building->finished_model);
  }
  poVar2 = (T_object *)0x0;
  building->building_flags = building->building_flags & 0xfffd;
  building->tilt = 0;
  *(byte *)&building->render_flags = (byte)building->render_flags | 0x20;
  building->roll = 0;
  if (((building->annex != 0) && (poVar1 = object_by_id[building->annex], (poVar1->flags2 & 1) == 0)
      ) && (poVar1->class != 0)) {
    poVar2 = poVar1;
  }
  if (poVar2 != (T_object *)0x0) {
    set_object_model(&poVar2->sprite,10,(ushort)hut_annex_models[poVar2->substate].model);
    if ((poVar2->render_flags & 8) != 0) {
      poVar2->morph = objs0_mem[(short)poVar2->sprite].morph_index;
    }
  }
  ensure_repair_plan(building);
  return;
}
