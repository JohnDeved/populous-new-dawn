#include "../original.h"

// 00422020
/* Test one step on the path grid; return 0 or an obstacle code */

undefined1 probe_path_step(T_path_node *position,int direction,int *last_probe)

{
  T_cell *cell;
  byte bVar1;
  byte bVar2;
  undefined1 uVar3;
  char cVar4;
  uint uVar5;
  int iVar6;
  byte bVar7;
  byte bStack_7;
  struct __attribute__((packed)) { undefined4 local_6; short local_2; } frame_6;

  uVar3 = 0;
  DAT_006513dc = '\0';
  bVar1 = (byte)position->x;
  bStack_7 = (byte)position->y;
  bVar7 = (char)path_directions[direction].x + bVar1;
  bVar2 = (char)path_directions[direction].y + bStack_7;
  PART(frame_6.local_6,0,2) = CONCAT11(bVar2,bVar7);
  iVar6 = (uint)bVar7 + (uint)bVar2 * 0x100;
  if ((*(byte *)(game_state.walk_map_pointer + (iVar6 >> 3)) & '\x01' << ((byte)iVar6 & 7)) == 0) {
    return 3;
  }
  uVar5 = ((ushort)frame_6.local_6 & 0xfe) * 2 | (ushort)frame_6.local_6 & 0xfe00;
  iVar6 = uVar5 * 4;
  cell = (T_cell *)(&game_state.cells[0].flags + uVar5);
  if ((T_cell *)*last_probe == cell) {
    return (char)last_probe[2];
  }
  if (position->in_vehicle == 0) {
    if ((*(uint *)(PART(game_state,755280,4) + 0x10) & 0x10007) == 0) {
      if ((*(byte *)((int)&game_state.cells[0].flags + iVar6 + 1) & 2) == 0) {
        if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 1) == 0) {
          if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 0x3c) == 0) {
            uVar3 = 4;
          }
          else if (DAT_006513d7 == '\0') {
            uVar3 = 4;
          }
          else {
            iVar6 = boarding_boat((T_object *)PART(game_state,755280,4),(int)cell);
            if ((iVar6 == 0) || (last_probe[1] == iVar6)) {
              uVar3 = 4;
            }
            else {
              DAT_006513dc = '\x01';
              last_probe[1] = iVar6;
            }
          }
        }
      }
      else {
        uVar3 = 1;
      }
    }
    else if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 1) == 0) {
      if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 0x3c) == 0) {
        uVar3 = 4;
      }
      else if (DAT_006513d7 == '\0') {
        uVar3 = 4;
      }
      else {
        iVar6 = boarding_boat((T_object *)PART(game_state,755280,4),(int)cell);
        if ((iVar6 == 0) || (last_probe[1] == iVar6)) {
          uVar3 = 4;
        }
        else {
          DAT_006513dc = '\x01';
          last_probe[1] = iVar6;
        }
      }
    }
    else if ((*(byte *)((int)&game_state.cells[0].flags + iVar6 + 1) & 2) != 0) {
      uVar3 = building_blocks_person((T_person *)PART(game_state,755280,4),cell);
    }
    goto LAB_0042229a;
  }
  if (position->in_vehicle != 1) goto LAB_0042229a;
  bVar2 = terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind;
  if ((bVar2 & 1) != 0) {
    if (DAT_006513d7 == '\0') {
      uVar3 = 5;
    }
    else {
      bStack_7 = bStack_7 & 0xfe;
      frame_6.local_6 = CONCAT22((ushort)(bVar1 & 0xfe) << 8,(ushort)frame_6.local_6);
      frame_6.local_2 = (ushort)bStack_7 << 8;
      cVar4 = vehicle_can_land(last_probe[1],(int)&frame_6.local_6 + 2);
      if (cVar4 == '\0') {
        uVar3 = 5;
      }
      else {
        DAT_006513dc = '\x01';
      }
    }
    goto LAB_0042229a;
  }
  if ((bVar2 & 0x3c) == 0) {
    cVar4 = vehicle_cell_free(frame_6.local_6,last_probe[1]);
joined_r0x00422296:
    if (cVar4 != '\0') goto LAB_0042229a;
  }
  else if ((bVar2 & 0x10) == 0) {
    cVar4 = vehicle_cell_free(frame_6.local_6,last_probe[1]);
    goto joined_r0x00422296;
  }
  uVar3 = 6;
LAB_0042229a:
  if (DAT_006513dc == '\0') {
    *last_probe = (int)cell;
    *(undefined1 *)(last_probe + 2) = uVar3;
    return uVar3;
  }
  *last_probe = 0;
  return uVar3;
}
