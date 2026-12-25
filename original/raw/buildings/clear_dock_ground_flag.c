#include "../original.h"

// 0040b6d0
/* Clear cell flag 0x1000000 around a boat house */

void clear_dock_ground_flag(T_building *object,int param_2)

{
  uint *puVar1;
  uint uVar2;
  undefined3 uVar3;
  byte index;
  char cVar4;
  byte *pbVar5;
  int iVar6;
  int iVar7;
  undefined4 local_330;
  struct __attribute__((packed)) { int local_32c; uint local_328; uint local_324; undefined1 local_320[6]; byte local_31a[794]; } frame_32c;

  iVar7 = 0;
  if (param_2 == 0) {
    iVar6 = (int)objs0_mem[(short)object->sprite].shapes
                 [(short)((int)((int)(short)object->angle +
                               ((int)(short)object->angle >> 0x1f & 0x1ffU)) >> 9)];
    local_330 = CONCAT31(((B3 *)((uint8_t *)&(local_330) + 1))->v,(char)(object->anchor_x >> 8)) & 0xfffffffe;
    local_330 = CONCAT22(PART(local_330,2,2),CONCAT11((char)(object->anchor_y >> 8),(char)local_330)) &
                0xfffffeff;
    PART(local_330,0,2) =
         CONCAT11(PART(local_330,1,1) - shapes[iVar6].origin_y,(char)local_330 - shapes[iVar6].origin_x)
    ;
    shape_cells(iVar6,local_330,frame_32c.local_320,&frame_32c.local_32c);
    if (0 < frame_32c.local_32c) {
      pbVar5 = frame_32c.local_31a;
      do {
        if ((*pbVar5 & 0x10) != 0) break;
        pbVar5 = pbVar5 + 8;
        iVar7 = iVar7 + 1;
      } while (iVar7 < frame_32c.local_32c);
    }
  }
  index = start_cell_search('\x02',0,0,4);
  if (index != 0) {
    local_330 = (CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfffe) & 0xfffffeff;
    cVar4 = next_search_cell(index,&frame_32c.local_324,&frame_32c.local_328);
    uVar2 = local_330;
    while (cVar4 != '\0') {
      PART(local_330,0,1) = (char)uVar2;
      cVar4 = (char)frame_32c.local_324 * '\x02' + (char)local_330;
      PART(local_330,0,2) = (undefined2)uVar2;
      ((B3 *)((uint8_t *)&(local_330) + 0))->v = CONCAT12(cVar4,(undefined2)local_330);
      uVar3 = (undefined3)local_330;
      PART(local_330,1,1) = (char)(uVar2 >> 8);
      local_330 = CONCAT13((char)frame_32c.local_328 * '\x02' + PART(local_330,1,1),uVar3);
      puVar1 = &game_state.cells[0].flags +
               ((PART(local_330,2,2) & 0xfe) * 2 | PART(local_330,2,2) & 0xfe00);
      *puVar1 = *puVar1 & 0xfeffffff;
      cVar4 = next_search_cell(index,&frame_32c.local_324,&frame_32c.local_328);
      uVar2 = local_330;
    }
    end_cell_search(index);
  }
  return;
}
