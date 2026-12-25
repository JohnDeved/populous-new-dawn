#include "../original.h"

// 004030c0
/* Prepare a building for the state it has just entered. */

void init_building_state(T_building *building)

{
  T_object *poVar1;
  uint uVar2;
  T_object *poVar3;

  if (building->state != 0) {
    building->building_flags = building->building_flags & 0xfff7;
  }
  switch(building->state) {
  case 1:
    if (building->model != 10) {
      set_object_model(&building->sprite,10,building->finished_model);
    }
    poVar3 = (T_object *)0x0;
    building->building_flags = building->building_flags & 0xfffd;
    building->tilt = 0;
    *(byte *)&building->render_flags = (byte)building->render_flags | 0x20;
    building->roll = 0;
    if (((building->annex != 0) &&
        (poVar1 = object_by_id[building->annex], (poVar1->flags2 & 1) == 0)) && (poVar1->class != 0)
       ) {
      poVar3 = poVar1;
    }
    if (poVar3 != (T_object *)0x0) {
      set_object_model(&poVar3->sprite,10,(ushort)hut_annex_models[poVar3->substate].model);
      if ((poVar3->render_flags & 8) != 0) {
        poVar3->morph = objs0_mem[(short)poVar3->sprite].morph_index;
      }
    }
    ensure_repair_plan(building);
    break;
  case 2:
    finish_building(building);
    break;
  case 3:
    building->flags2 = building->flags2 | 0x100000;
    building->collapse_timer = 2;
    break;
  case 4:
    start_building_fire(building);
    break;
  case 5:
    uVar2 = building->flags2;
    building->flags2 = uVar2 | 0x2000000;
    building->flags2 = uVar2 | 0x2100000;
    break;
  case 6:
    init_object_link(building,&building->progress);
    set_object_model(&building->sprite,
                     (byte)*(undefined2 *)&unit_type_array_building[building->model].draw_type,
                     building->finished_model);
  }
  if ((building->state != 2) && (building->workpiece != 0)) {
    delete_object(object_by_id[(short)building->workpiece]);
    building->workpiece = 0;
  }
  if ((building->smoke != 0) && ((building->state != 2 || (building->tribe != player_tribe)))) {
    delete_object(object_by_id[(short)building->smoke]);
    building->smoke = 0;
  }
  return;
}
