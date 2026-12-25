#include "../original.h"

// 00494d10
/* Get the route length to wood in a block; returns 1 without a route, 2 if it crosses foreign
   territory */

byte measure_timber_route(ushort from,ushort block,T_person *person,short *length,sbyte tribe)

{
  T_object *poVar1;
  bool bVar2;
  char cVar3;
  int iVar4;
  uint uVar5;
  T_object *poVar6;
  ushort *puVar7;
  undefined2 in_stack_00000006;
  undefined2 in_stack_0000000a;
  undefined1 uStack_31;
  undefined1 uStack_2f;
  byte bStack_2d;
  T_position local_2c;
  undefined1 local_24;
  undefined1 local_23;
  undefined1 local_20;
  undefined1 local_1f;
  int local_1c;
  int local_18;
  int local_14;
  undefined1 local_10 [2];
  ushort local_e [7];

  local_18 = 0;
  local_14 = 0;
  ordered_timber_cells(local_10,_from,(*(uint32_t *)&block));
  puVar7 = local_e;
  local_1c = 0;
  do {
    local_2c.x = ((*puVar7 & 0xfe) + 1) * 0x100;
    bStack_2d = (byte)(*puVar7 >> 8) & 0xfe;
    local_2c.y = (bStack_2d + 1) * 0x100;
    iVar4 = calc_point_height(local_2c.x,local_2c.y);
    local_2c.height = (short)iVar4;
    cVar3 = person_step_collision(person,&local_2c);
    if (cVar3 == '\0') {
      uVar5 = (*puVar7 & 0xfe) * 2 | *puVar7 & 0xfe00;
      bVar2 = true;
      if ((((((byte)session_flags & 8) == 0) && (player_tribe == tribe)) && ((level_flags & 4) != 0)
          ) && (((&game_state.cells[0].flags)[uVar5] & 8) == 0)) {
        bVar2 = false;
      }
      poVar6 = (T_object *)0x0;
      if (bVar2) {
        poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar5 * 2]];
        while ((poVar6 = (T_object *)0x0, poVar1 != (T_object *)0x0 &&
               ((poVar1->class != 5 ||
                (poVar6 = poVar1, (unit_type_array_scenery[poVar1->model].flags & 4) == 0))))) {
          poVar1 = object_by_id[poVar1->cell_next];
        }
      }
      if (poVar6 != (T_object *)0x0) {
        local_20 = (undefined1)from;
        local_24 = (undefined1)*puVar7;
        uStack_31 = (undefined1)(from >> 8);
        uStack_2f = (undefined1)(*puVar7 >> 8);
        local_1f = uStack_31;
        local_23 = uStack_2f;
        PART(game_state,755258,2) = SUB42(steep_walk_limit,0);
        PART(game_state,755280,4) = person;
        game_state.measure_route = 1;
        game_state.probed_route_length = 0;
        game_state.route_territories = 0;
        PART(game_state,755278,1) = 0;
        iVar4 = search_person_path(0,person,(ushort *)&local_20,(ushort *)&local_24,0,0);
        game_state.measure_route = 0;
        if (iVar4 != 1) {
          local_1c = 1;
          local_18 = game_state.probed_route_length;
          if (((uint)game_state.route_territories & ~(1 << (person->tribe & 0x1fU))) != 0) {
            local_14 = 1;
          }
          break;
        }
      }
    }
    puVar7 = puVar7 + 2;
  } while (puVar7 < &stack0x00000002);
  if (local_1c != 0) {
    *length = (short)local_18;
    return (local_14 == 0) - 1U & 2;
  }
  return 1;
}
