#include "../original.h"

// 004a8660
/* Nearest cell where a log may lie */

void find_log_drop_cell(short *param_1)

{
  byte index;
  char cVar1;
  byte bVar2;
  byte bVar3;
  undefined3 extraout_var;
  uint uVar4;
  undefined3 extraout_var_00;
  undefined3 uVar5;
  int iVar6;
  int iVar7;
  char local_19;
  char local_18;
  char cStack_17;
  undefined2 local_16;
  uint local_14;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  local_19 = '\0';
  index = start_cell_search('\x02',0,0,0x10);
  uVar5 = extraout_var;
  if (index != 0) {
    local_14 = (CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8)) & 0xfffe) &
               0xfffffeff;
    do {
      cVar1 = next_search_cell(index,&frame_8.local_8,&frame_8.local_4);
      if (cVar1 == '\0') goto LAB_004a883d;
      local_18 = (char)local_14;
      bVar2 = (char)frame_8.local_8 * '\x02' + local_18;
      cStack_17 = (char)(local_14 >> 8);
      bVar3 = (char)frame_8.local_4 * '\x02' + cStack_17;
      local_16 = CONCAT11(bVar3,bVar2);
      uVar4 = (local_16 & 0xfe) * 2 | local_16 & 0xfe00;
      if ((terrain_categories[(&game_state.cells[0].category)[uVar4 * 4] & 0xf].kind & 0x3c) == 0) {
        if ((terrain_categories[(&game_state.cells[0].category)[uVar4 * 4] & 0xf].kind & 1) == 0) {
LAB_004a87fb:
          local_19 = '\x01';
        }
        else if (((&game_state.cells[0].flags)[uVar4] & 0x606) == 0) {
          iVar6 = (uint)bVar3 * 0x100 + (uint)bVar2;
          if ((*(byte *)(game_state.walk_map_pointer + (iVar6 >> 3)) & '\x01' << ((byte)iVar6 & 7))
              != 0) {
            iVar6 = (uint)(byte)(bVar2 + 1) + (uint)bVar3 * 0x100;
            if ((*(byte *)(game_state.walk_map_pointer + (iVar6 >> 3)) & '\x01' << ((byte)iVar6 & 7)
                ) != 0) {
              iVar7 = (uint)(byte)(bVar3 + 1) * 0x100;
              iVar6 = (uint)bVar2 + iVar7;
              if (((*(byte *)(game_state.walk_map_pointer + (iVar6 >> 3)) &
                   '\x01' << ((byte)iVar6 & 7)) != 0) &&
                 (iVar7 = (uint)(byte)(bVar2 + 1) + iVar7,
                 (*(byte *)(game_state.walk_map_pointer + (iVar7 >> 3)) &
                 '\x01' << ((byte)iVar7 & 7)) != 0)) goto LAB_004a87fb;
            }
          }
        }
      }
    } while (local_19 == '\0');
    *param_1 = (ushort)bVar2 << 8;
    param_1[1] = (ushort)bVar3 << 8;
LAB_004a883d:
    end_cell_search(index);
    uVar5 = extraout_var_00;
  }
  return;
}
