#include "../original.h"

// 00403860
/* Take a building off the map: territory, occupants, ground cells, plan, workpiece, smoke and
   annex. */

void release_building(T_building *building)

{
  sbyte sVar1;
  byte bVar2;
  T_object *poVar3;
  T_object *poVar4;
  undefined2 unaff_retaddr;
  uint uVar5;

  if (game_state.tribes[building->tribe].player_type == 1) {
    uVar5 = (uint)game_state.tribes[building->tribe].defense_radius;
  }
  else {
    uVar5 = 0xb;
  }
  set_territory((T_object *)building,uVar5,1);
  sVar1 = building->inside;
  while (sVar1 != 0) {
    leave_building_slot((T_object *)building,0);
    sVar1 = building->inside;
  }
  register_building_footprint(building,'\0');
  register_building_footprint(building,'\x04');
  bVar2 = building->model;
  if (bVar2 == 4) {
    game_state.tower_coverage_dirty =
         game_state.tower_coverage_dirty | '\x01' << (building->tribe & 0x1fU);
  }
  else if (bVar2 == 10) {
    empty_42cfc0(CONCAT22(unaff_retaddr,CONCAT11((char)(building->y >> 8),(char)(building->x >> 8)))
                 & 0xfffffefe);
  }
  else if (bVar2 == 0x13) {
    release_attackers_of(building);
  }
  poVar4 = (T_object *)0x0;
  if (((building->plan != 0) && (poVar3 = object_by_id[building->plan], (poVar3->flags2 & 1) == 0))
     && (poVar3->class != 0)) {
    poVar4 = poVar3;
  }
  if (poVar4 != (T_object *)0x0) {
    delete_object(poVar4);
  }
  poVar4 = (T_object *)0x0;
  if (((building->workpiece != 0) &&
      (poVar3 = object_by_id[building->workpiece], (poVar3->flags2 & 1) == 0)) &&
     (poVar3->class != 0)) {
    poVar4 = poVar3;
  }
  if (poVar4 != (T_object *)0x0) {
    delete_object(poVar4);
  }
  poVar4 = (T_object *)0x0;
  if (((building->smoke != 0) && (poVar3 = object_by_id[building->smoke], (poVar3->flags2 & 1) == 0)
      ) && (poVar3->class != 0)) {
    poVar4 = poVar3;
  }
  if (poVar4 != (T_object *)0x0) {
    delete_object(poVar4);
  }
  poVar4 = (T_object *)0x0;
  if (((building->annex != 0) && (poVar3 = object_by_id[building->annex], (poVar3->flags2 & 1) == 0)
      ) && (poVar3->class != 0)) {
    poVar4 = poVar3;
  }
  if (poVar4 != (T_object *)0x0) {
    delete_object(poVar4);
  }
  return;
}
