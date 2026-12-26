#include "../original.h"

// 00460420
/* Next spiral cells around the defence post: cell the Shaman can walk to */

undefined4 find_defense_post_cell(T_tribe *tribe,T_person *person)

{
  short sVar1;
  int iVar3;
  int iVar4;
  ushort local_c;
  uint goal;
  uint start;

  iVar4 = 0;
  if (tribe->post_search_limit < tribe->post_search_index) {
    return 2;
  }
  iVar3 = 0;
  start = CONCAT11(person->y >> 8,person->x >> 8);
  if (tribe->post_search_step != 0) {
    do {
      if (1 < iVar4) {
        return 0x17;
      }
      local_c = tribe->post_search_cell;
      if (tribe->post_search_index != 0) {
        local_c = spiral_cell(local_c,tribe->post_search_index - 1,1);
      }
      tribe->post_search_index = tribe->post_search_index + 1;
      goal = local_c & 0xfefe;
      sVar1 = build_corrected_route(person,(uint *)&start,(uint *)&goal,0);
      if (sVar1 != 0) {
        tribe->post_found_cell = local_c;
        return 0x16;
      }
      iVar4 = iVar4 + 1;
      iVar3 = iVar3 + 1;
      person->flags4 = person->flags4 & 0xefffffff;
    } while (iVar3 < (int)(uint)tribe->post_search_step);
  }
  return 0x17;
}
