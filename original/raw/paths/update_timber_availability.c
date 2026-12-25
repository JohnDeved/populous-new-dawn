#include "../original.h"

// 00495390
/* Set the flags of a search: wood found, and wood outside the entrance cell */

void update_timber_availability(T_timber_search *search)

{
  byte bVar1;
  ushort uVar2;
  T_object *poVar3;
  bool bVar4;
  bool bVar5;
  char cVar6;
  ushort *puVar7;
  uint uVar8;
  ushort local_10;
  undefined2 local_e;
  T_timber_candidate *local_c;
  ushort local_8 [4];

  bVar1 = search->flags;
  search->flags = bVar1 & 0xef;
  local_c = search->first;
  search->flags = bVar1 & 0xcf;
  local_10 = search->cell & 0xfcfc;
  if (local_c == (T_timber_candidate *)0x0) {
    return;
  }
  do {
    if ((local_c->flags & 4) == 0) {
      search->flags = search->flags | 0x10;
      local_8[0] = local_c->cell;
      if (local_8[0] != local_10) {
        search->flags = search->flags | 0x20;
        return;
      }
      PART(local_e,1,1) = (char)(local_8[0] >> 8);
      cVar6 = PART(local_e,1,1);
      PART(local_e,1,1) = PART(local_e,1,1) + '\x02';
      PART(local_e,0,1) = (char)local_8[0];
      local_8[1] = local_e;
      bVar5 = false;
      PART(local_e,0,1) = (char)local_e + '\x02';
      local_8[2] = local_e;
      local_e = CONCAT11(cVar6,(char)local_e);
      local_8[3] = local_e;
      puVar7 = local_8;
      do {
        if (bVar5) goto LAB_00495507;
        uVar2 = *puVar7;
        if (uVar2 != search->cell) {
          uVar8 = (uVar2 & 0xfe) * 2 | uVar2 & 0xfe00;
          bVar4 = true;
          if ((((((byte)session_flags & 8) == 0) && (search->tribe == player_tribe)) &&
              ((level_flags & 4) != 0)) && (((&game_state.cells[0].flags)[uVar8] & 8) == 0)) {
            bVar4 = false;
          }
          if (bVar4) {
            poVar3 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar8 * 2]];
            while ((poVar3 != (T_object *)0x0 && (!bVar5))) {
              if ((poVar3->class == 5) && ((unit_type_array_scenery[poVar3->model].flags & 4) != 0))
              {
                bVar5 = true;
              }
              poVar3 = object_by_id[poVar3->cell_next];
            }
          }
        }
        puVar7 = puVar7 + 1;
      } while (puVar7 < &stack0x00000000);
      if (bVar5) {
LAB_00495507:
        search->flags = search->flags | 0x20;
        return;
      }
    }
    local_c = local_c->next;
    if (local_c == (T_timber_candidate *)0x0) {
      return;
    }
  } while( true );
}
