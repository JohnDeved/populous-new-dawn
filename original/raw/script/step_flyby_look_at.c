#include "../original.h"

// 00449d80
/* WARNING: Removing unreachable block (ram,0x00449ee5) */
/* WARNING: Removing unreachable block (ram,0x00449eef) */
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance a look-at track */

undefined4 step_flyby_look_at(void)

{
  ushort *puVar1;
  short sVar2;
  ushort uVar3;
  short sVar4;
  uint uVar5;
  int iVar6;
  uint uVar7;
  undefined4 uStack_4;

  sVar2 = (short)PART(game_state,838524,2) / 2;
  if ((short)PART(game_state,838522,2) < sVar2) {
    iVar6 = (int)(short)PART(game_state,838522,2);
    if (((PART(game_state,838670,4) & 0x7fffffff) != 0) || ((PART(game_state,838658,4) & 0x7fffffff) != 0))
    {
      if ((float)PART(game_state,838670,4) <= (float)iVar6) {
        if ((float)PART(game_state,838674,4) <= (float)iVar6) {
          PART(game_state,838662,4) = (float)(sVar2 - iVar6) * (float)PART(game_state,838654,4);
        }
        else {
          PART(game_state,838662,4) = PART(game_state,838658,4);
        }
      }
      else {
        PART(game_state,838662,4) =
             (float)PART(game_state,838650,4) * (float)iVar6 + (float)PART(game_state,838666,4);
      }
      PART(game_state,838662,4) = (float)PART(game_state,838662,4) + (float)_DAT_0058f2f0;
    }
    iVar6 = (int)player_tribe;
    uVar3 = __ftol();
    game_state.tribes[iVar6].camera_angle = uVar3;
  }
  else {
    if (PART(game_state,838522,2) == sVar2) {
      PART(game_state,838658,4) = ABS((float)PART(game_state,838662,4));
      PART(game_state,838650,4) = ABS((float)PART(game_state,838650,4));
    }
    uStack_4 = (ushort)PART(game_state,838646,2) & 0xfffffefe;
    uVar7 = (uint)(ushort)(((byte)uStack_4 + 1) * 0x100 - game_state.tribes[player_tribe].camera_x);
    uVar5 = (uint)(ushort)((PART(uStack_4,1,1) + 1) * 0x100 - game_state.tribes[player_tribe].camera_y);
    if (0x7fff < uVar7) {
      uVar7 = uVar7 - 0x10000;
    }
    if (0x7fff < uVar5) {
      uVar5 = uVar5 - 0x10000;
    }
    uVar3 = calc_angle(uVar7,-uVar5);
    sVar2 = angle_distance(uVar3 & 0x7ff,game_state.tribes[player_tribe].camera_angle);
    sVar4 = turn_direction(uVar3 & 0x7ff,game_state.tribes[player_tribe].camera_angle);
    PART(game_state,838658,4) = (float)PART(game_state,838658,4) + (float)PART(game_state,838650,4);
    if (_DAT_0058f2f8 < (float)PART(game_state,838658,4)) {
      PART(game_state,838658,4) = 0x43800000;
    }
    if ((float)PART(game_state,838658,4) < (float)(int)sVar2) {
      sVar2 = __ftol();
    }
    puVar1 = &game_state.tribes[player_tribe].camera_angle;
    *puVar1 = *puVar1 + sVar2 * sVar4;
  }
  iVar6 = (int)player_tribe;
  _render_state_flags = _render_state_flags | 0x80;
  puVar1 = &game_state.tribes[iVar6].camera_angle;
  *puVar1 = *puVar1 & 0x7ff;
  return CONCAT31((int3)(CONCAT22((short)((uint)(iVar6 * 0xb) >> 0x10),PART(game_state,838524,2)) >> 8),
                  (short)PART(game_state,838524,2) <= (short)PART(game_state,838522,2));
}
