#include "../original.h"

// 00460270
/* Next spiral cells around the defence post: own Tower the Shaman can walk to */

undefined4
find_defense_post_tower
          (T_tribe *tribe,T_person *person,undefined4 param_4,uint param_5,
          ushort *param_6,ushort *param_7)

{
  T_building *building;
  short sVar1;
  int iVar3;
  ushort local_12;
  uint goal;
  short local_c [2];
  uint start;
  int local_4;

  iVar3 = 0;
  if (tribe->post_search_limit < tribe->post_search_index) {
    return 2;
  }
  local_4 = 0;
  start = CONCAT11(person->y >> 8,person->x >> 8);
  if (tribe->post_search_step != 0) {
    do {
      if (1 < iVar3) {
        return 0x15;
      }
      local_12 = tribe->post_search_cell;
      if (tribe->post_search_index != 0) {
        local_12 = spiral_cell(local_12,tribe->post_search_index - 1,1);
      }
      tribe->post_search_index = tribe->post_search_index + 1;
      for (building = (T_building *)
                      object_by_id
                      [(short)(&game_state.cells[0].first_object)
                              [((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 2]];
          building != (T_building *)0x0; building = (T_building *)object_by_id[building->cell_next]) {
        if ((((building->class == 2) && (building->model == param_5)) &&
            (building->tribe == tribe->index)) && (building->state != 1)) {
          *param_7 = building->id;
          building_outside_point(building,local_c);
          goal = CONCAT11((char)((ushort)local_c[1] >> 8),(char)((ushort)local_c[0] >> 8));
          sVar1 = build_corrected_route(person,(uint *)&start,(uint *)&goal,0);
          if (sVar1 != 0) {
            *param_6 = goal & 0xfefe;
            return 0x14;
          }
          person->flags4 = person->flags4 & 0xefffffff;
          iVar3 = iVar3 + 1;
          break;
        }
      }
      local_4 = local_4 + 1;
    } while (local_4 < (int)(uint)tribe->post_search_step);
  }
  return 0x15;
}
