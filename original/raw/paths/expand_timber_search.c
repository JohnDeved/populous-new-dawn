#include "../original.h"

// 00493fa0
/* Look through the next rings around the entrance and add blocks with wood */

void expand_timber_search(T_timber_search *search)

{
  ushort uVar1;
  ushort uVar2;
  T_object *poVar3;
  T_timber_candidate *ptVar4;
  bool bVar5;
  byte index;
  char cVar6;
  char cVar7;
  sbyte sVar8;
  uint uVar9;
  int iVar10;
  int iVar11;
  int iVar12;
  T_timber_candidate *ptVar13;
  ushort *puVar14;
  T_timber_candidate *ptVar15;
  int iVar16;
  int count;
  byte bStack_213;
  undefined2 local_212;
  ushort local_210;
  byte local_20e;
  byte bStack_20d;
  ushort *local_20c;
  struct __attribute__((packed)) { uint local_208; uint local_204; undefined4 local_200; char tail[508]; } frame_208;

  iVar16 = search->step * 2;
  index = start_cell_search('\x02',search->start_angle,timber_search_rings[iVar16],
                            timber_search_rings[iVar16 + 1]);
  if (index != 0) {
    uVar1 = search->cell;
    iVar16 = 0;
    do {
      cVar6 = next_search_cell(index,&frame_208.local_208,&frame_208.local_204);
      if (cVar6 == '\0') goto LAB_00494186;
      local_20e = (byte)uVar1;
      cVar6 = (char)frame_208.local_208 * '\x02' + local_20e;
      bStack_20d = (byte)(uVar1 >> 8);
      cVar7 = (char)frame_208.local_204 * '\x02' + bStack_20d;
      local_212 = CONCAT11(cVar7,cVar6);
      uVar9 = (local_212 & 0xfe) * 2 | local_212 & 0xfe00;
      bVar5 = true;
      if ((((((byte)session_flags & 8) == 0) && (search->tribe == player_tribe)) &&
          (((byte)level_flags & 4) != 0)) && (((&game_state.cells[0].flags)[uVar9] & 8) == 0)) {
        bVar5 = false;
      }
      if (bVar5) {
        for (poVar3 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar9 * 2]];
            poVar3 != (T_object *)0x0; poVar3 = object_by_id[poVar3->cell_next]) {
          if ((poVar3->class == 5) && ((unit_type_array_scenery[poVar3->model].flags & 4) != 0)) {
            bVar5 = false;
            puVar14 = (ushort *)&frame_208.local_200;
            local_210 = CONCAT11(cVar7,cVar6) & 0xfcfc;
            iVar10 = 0;
            if (0 < iVar16) {
              do {
                if (*puVar14 == local_210) {
                  bVar5 = true;
                  break;
                }
                iVar10 = iVar10 + 1;
                puVar14 = puVar14 + 2;
              } while (iVar10 < iVar16);
            }
            if (!bVar5) {
              *puVar14 = local_210;
              iVar10 = (uint)(byte)local_210 - (uint)local_20e;
              if (iVar10 < 0) {
                iVar10 = (uint)local_20e - (uint)(byte)local_210;
              }
              if (0x80 < iVar10) {
                iVar10 = 0x100 - iVar10;
              }
              bStack_213 = (byte)(local_210 >> 8);
              iVar11 = (uint)bStack_213 - (uint)bStack_20d;
              if (iVar11 < 0) {
                iVar11 = (uint)bStack_20d - (uint)bStack_213;
              }
              if (0x80 < iVar11) {
                iVar11 = 0x100 - iVar11;
              }
              iVar12 = iVar11;
              if (iVar10 < iVar11) {
                iVar12 = iVar10;
                iVar10 = iVar11;
              }
              iVar16 = iVar16 + 1;
              puVar14[1] = (short)(iVar12 / 2) + (short)iVar10;
              if (0x7f < iVar16) goto LAB_00494186;
              break;
            }
          }
        }
      }
    } while( true );
  }
  count = frame_208.local_200;  // left over from an earlier call: the original never sets it here
LAB_00494199:
  local_20c = (ushort *)&frame_208.local_200;
  if (0 < count) {
    do {
      uVar1 = local_20c[1];
      ptVar15 = (T_timber_candidate *)0x0;
      uVar2 = *local_20c;
      bVar5 = false;
      for (ptVar13 = search->first; ptVar13 != (T_timber_candidate *)0x0; ptVar13 = ptVar13->next) {
        if (ptVar13->cell == uVar2) {
          bVar5 = true;
          break;
        }
        if (ptVar13->cost < (short)uVar1) {
          ptVar15 = ptVar13;
        }
      }
      if (!bVar5) {
        iVar16 = 0;
        ptVar13 = game_state.timber_candidates;
        do {
          iVar10 = iVar16;
          if ((ptVar13->flags & 1) == 0) break;
          iVar16 = iVar16 + 1;
          ptVar13 = ptVar13 + 1;
          iVar10 = -1;
        } while (iVar16 < 0x1e00);
        if (iVar10 != -1) {
          ptVar13->flags = 1;
          ptVar13->cell = uVar2;
          ptVar13->cost = uVar1;
          if (iVar10 != -1) {
            ptVar13 = game_state.timber_candidates + iVar10;
            if (ptVar15 == (T_timber_candidate *)0x0) {
              game_state.timber_candidates[iVar10].previous = (T_timber_candidate *)0x0;
              game_state.timber_candidates[iVar10].next = search->first;
              search->first = ptVar13;
              ptVar4 = game_state.timber_candidates[iVar10].next;
            }
            else {
              ptVar4 = ptVar15->next;
              ptVar15->next = ptVar13;
              game_state.timber_candidates[iVar10].previous = ptVar15;
              game_state.timber_candidates[iVar10].next = ptVar4;
            }
            if (ptVar4 != (T_timber_candidate *)0x0) {
              ptVar4->previous = ptVar13;
            }
            search->candidate_count = search->candidate_count + 1;
            search->unchecked_count = search->unchecked_count + 1;
            PART(game_state,644608,4) = PART(game_state,644608,4) + 1;
          }
        }
      }
      local_20c = local_20c + 2;
      count = count + -1;
    } while (count != 0);
  }
  sVar8 = search->step + 1;
  search->step = sVar8;
  if ((search->steps <= sVar8) && ((search->flags & 2) != 0)) {
    search->flags = search->flags & 0xfd;
    if (0 < (int)PART(game_state,644604,4)) {
      PART(game_state,644604,4) = PART(game_state,644604,4) + -1;
    }
    PART(game_state,644612,4) = 1;
    PART(game_state,644616,4) = 3;
    PART(game_state,644620,4) = 2;
    PART(game_state,644624,4) = 1;
    if (999 < (int)PART(game_state,644608,4)) {
      PART(game_state,644616,4) = 1;
      PART(game_state,644624,4) = 3;
      return;
    }
    if (499 < (int)PART(game_state,644608,4)) {
      PART(game_state,644616,4) = 1;
      PART(game_state,644624,4) = 2;
      return;
    }
    if (299 < (int)PART(game_state,644608,4)) {
      PART(game_state,644616,4) = 1;
      PART(game_state,644624,4) = 1;
    }
  }
  return;
LAB_00494186:
  end_cell_search(index);
  count = iVar16;
  goto LAB_00494199;
}
