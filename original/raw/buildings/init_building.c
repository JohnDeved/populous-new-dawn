#include "../original.h"

// 00402ec0
/* Set up a new building, with extra steps for docks, the Vault and the Prison. */

void init_building(T_building *building)

{
  int iVar1;

  switch(building->model) {
  case 1:
    set_up_building(building);
    break;
  case 2:
    set_up_building(building);
    break;
  case 3:
    set_up_building(building);
    break;
  case 4:
    set_up_building(building);
    break;
  case 5:
    set_up_building(building);
    break;
  case 6:
    set_up_building(building);
    break;
  case 7:
    set_up_building(building);
    break;
  case 8:
    set_up_building(building);
    break;
  case 9:
    set_up_building(building);
    break;
  case 10:
  case 0xc:
    break;
  case 0xb:
    set_up_building(building);
    break;
  case 0xd:
    set_up_building(building);
    clear_dock_ground_flag(building,0);
    break;
  case 0xe:
    set_up_building(building);
    clear_dock_ground_flag(building,0);
    break;
  case 0xf:
    set_up_building(building);
    break;
  case 0x10:
    set_up_building(building);
    break;
  default:
    set_up_building(building);
    break;
  case 0x12:
    set_up_building(building);
    building->tribe = -1;
    if ((building->flags2 & 0x100000) == 0) {
      empty_unit_function(building);
      building->state = 2;
      init_object_state((T_object *)building);
    }
    building->flags2 = building->flags2 | 0x100000;
    set_object_model(&building->sprite,
                     (byte)*(undefined2 *)&unit_type_array_building[building->model].draw_type,0x9a)
    ;
    break;
  case 0x13:
    set_up_building(building);
    if ((building->flags2 & 0x100000) == 0) {
      empty_unit_function(building);
      building->state = 2;
      init_object_state((T_object *)building);
    }
    building->flags3 = building->flags3 & 0xffffff7f;
    building->flags2 = building->flags2 | 0x100000;
  }
  building->attacker = 0xff;
  iVar1 = calc_point_height(building->x,building->y);
  building->height = (short)iVar1;
  building->flags4 = building->flags4 & 0xfffffbff;
  return;
}
