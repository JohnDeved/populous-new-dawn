#include "../original.h"

// 004da2a0
/* Every 16 turns: alarm for an enemy in a tower's range, reveal a Spy in the range of a tower held
   by a Spy of the copied tribe */

undefined1 check_tower_sight(T_person *person)

{
  int iVar1;
  byte bVar2;
  undefined1 uVar3;
  uint uVar4;
  byte bVar5;
  uint uVar6;
  undefined4 local_8;
  uint local_4;

  uVar3 = 0;
  if ((person->counter & 0xf) != 0) {
    return 0;
  }
  if (DAT_008922dc == person) {
    if (person->tribe == -1) {
      return 0;
    }
    PART(local_8,0,2) = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    iVar1 = (((ushort)local_8 & 0xfe) * 2 | (ushort)local_8 & 0xfe00) * 4;
    if (((int)(char)(&game_state.cells[0].site_and_towers)[iVar1] &
         ~(1 << (person->tribe + 4U & 0x1f)) & 0xf0U) == 0) {
      return 0;
    }
    uVar4 = 0;
    if (game_state.tribes_in_level == 0) {
      return 0;
    }
    do {
      if (((1 << ((byte)uVar4 & 0x1f) & (uint)(&game_state.cells[0].territory)[iVar1]) != 0) &&
         (person->model == 5)) {
        if ((person->disguise & 0x3f) == 0) {
          uVar6 = (uint)(person->disguise >> 6);
        }
        else {
          uVar6 = (uint)person->tribe;
        }
        if ((uVar6 == uVar4) && ((person->flags4 & 0x1000) == 0)) {
          person->disguise = person->tribe << 6;
        }
      }
      uVar4 = uVar4 + 1;
    } while ((int)uVar4 < (int)(uint)game_state.tribes_in_level);
    return 0;
  }
  if (person->state == 0x17) {
    return 0;
  }
  bVar2 = person->tribe;
  if (bVar2 == 0xff) {
    return 0;
  }
  PART(local_8,0,2) = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
  iVar1 = (((ushort)local_8 & 0xfe) * 2 | (ushort)local_8 & 0xfe00) * 4;
  if ((((bVar2 == player_tribe) ||
       ((1 << (player_tribe + 4U & 0x1f) & (int)(char)(&game_state.cells[0].site_and_towers)[iVar1])
        == 0)) || ((person->flags2 & 0x10000) != 0)) ||
     ((person->state == 0x19 || (person->state == 0x1d)))) goto LAB_004da45a;
  if ((player_tribe == -1) || ((bVar2 == 0xff || (bVar2 == player_tribe)))) {
    bVar5 = 1;
  }
  else {
    bVar5 = game_state.alliances[player_tribe] & '\x01' << (bVar2 & 0x1f);
  }
  if (bVar5 != 0) goto LAB_004da45a;
  if (person->model == 5) {
    bVar5 = person->disguise;
    if ((bVar5 & 0x3f) == 0) {
      local_4 = (uint)(bVar5 >> 6);
      if (local_4 == (int)player_tribe) goto LAB_004da3e8;
    }
    else if (player_tribe == person->tribe) {
LAB_004da3e8:
      if ((bVar5 & 0x3f) == 0) {
        uVar4 = 1 << (bVar5 >> 6) & (uint)(&game_state.cells[0].territory)[iVar1];
      }
      else {
        uVar4 = 1 << (person->tribe & 0x1fU) & (uint)(&game_state.cells[0].territory)[iVar1];
      }
      if (uVar4 == 0) goto LAB_004da45a;
    }
  }
  if ((person->flags4 & 0x1000) == 0) {
    uVar3 = 1;
    DAT_008922dc = person;
    DAT_0089c6a5 = 0x60;
    PART(local_8,0,2) = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
    local_8 = (uint)(ushort)local_8;
    DAT_0089c6a1 = local_8;
  }
LAB_004da45a:
  if ((((int)(char)(&game_state.cells[0].site_and_towers)[iVar1] & ~(1 << (bVar2 + 4 & 0x1f)) &
       0xf0U) != 0) && (uVar4 = 0, game_state.tribes_in_level != 0)) {
    do {
      if (((1 << ((byte)uVar4 & 0x1f) & (uint)(&game_state.cells[0].territory)[iVar1]) != 0) &&
         (person->model == 5)) {
        if ((person->disguise & 0x3f) == 0) {
          uVar6 = (uint)(person->disguise >> 6);
        }
        else {
          uVar6 = (uint)person->tribe;
        }
        if ((uVar6 == uVar4) && ((person->flags4 & 0x1000) == 0)) {
          person->disguise = person->tribe << 6;
        }
      }
      uVar4 = uVar4 + 1;
    } while ((int)uVar4 < (int)(uint)game_state.tribes_in_level);
    return uVar3;
  }
  return uVar3;
}
