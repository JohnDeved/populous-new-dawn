#include "../original.h"

// 00421b70
/* Drop route points that a clear straight line can skip, up to four at once, until nothing changes
    */

undefined1 smooth_search_path(T_path_node *nodes,uint first)

{
  undefined2 uVar1;
  bool bVar2;
  undefined1 uVar3;
  char cVar4;
  int iVar5;
  T_path_node *to;
  uint uVar6;
  undefined1 local_19;
  T_path_node *local_18;
  uint local_10;
  T_path_node local_c;
  undefined2 uStack_2;

  local_19 = 0;
  do {
    local_10 = first;
    if (first == 0) {
      uVar1 = *(undefined2 *)&nodes->in_vehicle;
      local_c.x = nodes->x;
      local_c.y = nodes->y;
    }
    else {
      local_c.y = nodes[first + 1].y;
      local_c.x = nodes[first + 1].x;
      uVar1 = *(undefined2 *)&nodes[first + 1].in_vehicle;
    }
    stack0xfffffffc = CONCAT22(uStack_2,uVar1);
    bVar2 = false;
    if (first < (uint)nodes[0x102].x) {
      local_18 = nodes + first + 2;
      uVar6 = first;
      do {
        iVar5 = 4;
        to = nodes + uVar6 + 6;
        do {
          if ((uVar6 + iVar5 < (uint)nodes[0x102].x) && (to->in_vehicle == local_c.in_vehicle)) {
            cVar4 = path_segment_clear(&local_c,to,local_c.in_vehicle);
            if (cVar4 != '\0') {
              uVar6 = uVar6 + iVar5;
              bVar2 = true;
              local_19 = 1;
              goto LAB_00421c72;
            }
          }
          to = to + -1;
          iVar5 = iVar5 + -1;
        } while (iVar5 != 0);
        local_18->x = nodes[uVar6 + 2].x;
        local_18->y = nodes[uVar6 + 2].y;
        uVar3 = nodes[uVar6 + 2].field_0x9;
        local_18->in_vehicle = nodes[uVar6 + 2].in_vehicle;
        local_18->field_0x9 = uVar3;
        local_c.x = local_18->x;
        uVar6 = uVar6 + 1;
        local_c.y = local_18->y;
        local_10 = local_10 + 1;
        stack0xfffffffc = CONCAT22(uStack_2,*(undefined2 *)&local_18->in_vehicle);
        local_18 = local_18 + 1;
LAB_00421c72:
      } while (uVar6 < (uint)nodes[0x102].x);
    }
    nodes[0x102].x = local_10;
    if (!bVar2) {
      return local_19;
    }
  } while( true );
}
