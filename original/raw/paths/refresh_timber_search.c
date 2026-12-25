#include "../original.h"

// 004935c0
/* Find or start the wood search for an entrance cell and note its walker */

int refresh_timber_search(sbyte *search,ushort cell,ushort angle,T_person *person)

{
  byte *pbVar1;
  int iVar2;
  undefined4 uVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  int iVar7;
  T_timber_search *ptVar8;
  ushort local_2;

  iVar4 = -1;
  iVar6 = (int)*search;
  local_2 = cell & 0xfefe;
  iVar5 = -1;
  if (((game_state.timber_searches[iVar6].flags & 1) != 0) &&
     (game_state.timber_searches[iVar6].cell == local_2)) {
    iVar5 = iVar6;
  }
  if (iVar5 != -1) goto LAB_0049371e;
  iVar6 = 0;
  iVar7 = 0x93a7a0;
  do {
    if ((*(byte *)(iVar7 + 3) & 1) == 0) {
      if (iVar4 == -1) {
        iVar4 = iVar6;
      }
    }
    else {
      iVar2 = iVar6;
      if (*(ushort *)(iVar7 + 4) == local_2) break;
    }
    iVar6 = iVar6 + 1;
    iVar7 = iVar7 + 0x18;
    iVar2 = iVar5;
  } while (iVar6 < 0x78);
  iVar5 = iVar2;
  if (iVar5 != -1) goto LAB_0049371e;
  if (iVar4 != -1) {
    ptVar8 = game_state.timber_searches + iVar4;
    for (iVar5 = 6; iVar5 != 0; iVar5 = iVar5 + -1) {
      ptVar8->step = 0;
      ptVar8->steps = 0;
      ptVar8->tribe = 0;
      ptVar8->flags = 0;
      ptVar8 = (T_timber_search *)&ptVar8->cell;
    }
    game_state.timber_searches[iVar4].steps = 5;
    pbVar1 = &game_state.timber_searches[iVar4].flags;
    *pbVar1 = *pbVar1 | 1;
    game_state.timber_searches[iVar4].cell = local_2;
    uVar3 = 3;
    game_state.timber_searches[iVar4].start_angle = angle;
    PART(game_state,644600,4) = PART(game_state,644600,4) + 1;
    pbVar1 = &game_state.timber_searches[iVar4].flags;
    *pbVar1 = *pbVar1 | 2;
    PART(game_state,644604,4) = PART(game_state,644604,4) + 1;
    PART(game_state,644612,4) = 1;
    PART(game_state,644616,4) = 3;
    PART(game_state,644624,4) = 1;
    PART(game_state,644620,4) = 2;
    iVar5 = iVar4;
    if ((int)PART(game_state,644608,4) < 1000) {
      if ((int)PART(game_state,644608,4) < 500) {
        if (299 < (int)PART(game_state,644608,4)) {
          uVar3 = 1;
          goto LAB_00493714;
        }
      }
      else {
        PART(game_state,644616,4) = 1;
        PART(game_state,644624,4) = 2;
      }
    }
    else {
LAB_00493714:
      PART(game_state,644616,4) = 1;
      PART(game_state,644624,4) = uVar3;
    }
  }
  if (iVar5 == -1) {
    return -1;
  }
LAB_0049371e:
  *search = (sbyte)iVar5;
  if (person == (T_person *)0x0) {
    game_state.timber_searches[iVar5].tribe = -1;
    game_state.timber_searches[iVar5].person = 0;
    return iVar5;
  }
  game_state.timber_searches[iVar5].tribe = person->tribe;
  game_state.timber_searches[iVar5].person = person->id;
  return iVar5;
}
