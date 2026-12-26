#include "../original.h"

// 004649b0
/* State 9: tumble and burst; no code sets this state */

void step_tumbling_vehicle(T_building *building)

{
  ushort uVar1;
  uint uVar2;
  T_object *poVar3;

  uVar1 = unit_type_array_vehicle[building->model].flags;
  building->render_flags = building->render_flags & 0xffdf;
  uVar2 = uVar1 & 0xffffff01;
  if ((char)uVar2 == '\0') {
    building->roll = building->roll + 0xccU & 0x7ff;
    building->tilt = building->tilt + 0x99U & 0x7ff;
    uVar2 = calc_point_height(building->x,building->y);
    if (building->height <= (short)uVar2) {
      building->training_timer = 0;
    }
  }
  uVar1 = building->training_timer - 1;
  building->training_timer = uVar1;
  if ((short)uVar1 < 1) {
    collapse_building_faces
              (building,0,0,0xffffffff,0,
               CONCAT31((int3)(CONCAT22((short)(uVar2 >> 0x10),uVar1) >> 8),
                        (building->annex & 0x40) != 0),0xffffffff,0xffffffff,0);
    poVar3 = create_object(7,1,building->tribe,(T_position *)&building->x);
    if (poVar3 != (T_object *)0x0) {
      set_blast_parameters(poVar3,3,2,5,0x62,0x8c,1,0);
    }
    delete_object(building);
    if ((unit_type_array_vehicle[building->model].flags & 1) == 0) {
      play_sound(poVar3,0x4d,0);
      return;
    }
    play_sound(poVar3,0x4c,0);
  }
  return;
}
