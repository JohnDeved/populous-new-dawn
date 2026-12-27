#include "../original.h"

// 0043e480
/* Take this turn's order packets from queues, network or recording; false while any are missing */

char collect_orders(void)

{
  undefined1 uVar1;
  byte bVar2;
  undefined2 uVar3;
  uint uVar4;
  bool found;
  int iVar6;
  ulong now;
  T_order_packet *poVar8;
  byte *pbVar9;
  short sVar10;
  T_order_packet_queue *poVar11;
  T_order_packet_queue *waiting;
  uint *last_seen;
  int checked;
  uint uVar15;
  int iVar16;
  T_struct_g2 *player;
  bool bVar18;
  char complete;
  byte *tribe_active;
  int tribe_index;

  if (((byte)session_flags & 8) == 0) {
    tribe_index = 0;
    complete = '\x01';
    poVar11 = tribe_commands;
    if (game_state.tribe_count != 0) {
      tribe_active = &game_state.tribes[0].active;
      do {
        if (complete == '\0') break;
        iVar6 = (int)poVar11->read_index;
        if (*tribe_active == 0) {
          (&poVar11->field_0x12)[iVar6 * 0xf] = 0;
        }
        else {
          iVar16 = (short)poVar11->write_index - iVar6;
          if (iVar16 < 0) {
            iVar16 = iVar16 + 100;
          }
          checked = 0;
          found = false;
          waiting = (T_order_packet_queue *)(&poVar11->field_0x6 + iVar6 * 0xf);
          if (0 < iVar16) {
            do {
              if (found) goto LAB_0043e534;
              if (poVar11 + 1 <= waiting) {
                waiting = (T_order_packet_queue *)&poVar11->field_0x6;
              }
              PART(uVar15,0,2) = waiting->write_index;
              PART(uVar15,2,2) = waiting->read_index;
              if (uVar15 == game_state.order_turn) {
                found = true;
              }
              checked = checked + 1;
            } while (checked < iVar16);
          }
          if (!found) {
            complete = '\0';
          }
        }
LAB_0043e534:
        poVar11 = poVar11 + 1;
        tribe_index = tribe_index + 1;
        tribe_active = tribe_active + 0xc65;
      } while (tribe_index < (int)(uint)game_state.tribe_count);
    }
    iVar6 = 0;
    if (complete == '\0') {
      return '\0';
    }
    poVar11 = tribe_commands;
    if (game_state.tribe_count != 0) {
      poVar8 = game_state.order_packets;
      do {
        sVar10 = poVar11->read_index;
        poVar8->turn = *(uint *)(&poVar11->field_0x6 + sVar10 * 0xf);
        poVar8->arg1 = *(uint *)(&poVar11->field_0xa + sVar10 * 0xf);
        poVar8->arg2 = *(uint *)(&poVar11->field_0xe + sVar10 * 0xf);
        *(undefined2 *)&poVar8->command = *(undefined2 *)(&poVar11->field_0x12 + sVar10 * 0xf);
        poVar8->field_0xe = (&poVar11->field_0x14)[sVar10 * 0xf];
        sVar10 = poVar11->read_index + 1;
        poVar11->read_index = sVar10;
        if (99 < sVar10) {
          poVar11->read_index = 0;
        }
        poVar11->packet_waiting = 0;
        poVar8 = poVar8 + 1;
        iVar6 = iVar6 + 1;
        poVar11 = poVar11 + 1;
      } while (iVar6 < (int)(uint)game_state.tribe_count);
    }
    if ((PART(level_flags_1,2,1) & 0x40) == 0) {
      if ((PART(level_flags_1,2,1) & 0x80) != 0) {
        _fread(game_state.order_packets,0xf,4,DAT_008956d3);
      }
    }
    else {
      _fwrite(game_state.order_packets,0xf,4,DAT_008956d3);
    }
  }
  else {
    iVar16 = (int)player_tribe;
    found = false;
    iVar6 = tribe_commands[iVar16].read_index * 0xf;
    uVar15 = *(uint *)(&tribe_commands[iVar16].field_0xa + iVar6);
    uVar4 = *(uint *)(&tribe_commands[iVar16].field_0xe + iVar6);
    game_state.order_packets[iVar16].turn = *(uint *)(&tribe_commands[iVar16].field_0x6 + iVar6);
    uVar3 = *(undefined2 *)(&tribe_commands[iVar16].field_0x12 + iVar6);
    game_state.order_packets[iVar16].arg1 = uVar15;
    uVar1 = (&tribe_commands[iVar16].field_0x14)[iVar6];
    game_state.order_packets[iVar16].arg2 = uVar4;
    bVar18 = DAT_0089569d == '\0';
    *(undefined2 *)&game_state.order_packets[iVar16].command = uVar3;
    game_state.order_packets[iVar16].field_0xe = uVar1;
    if (bVar18) {
      if (game_state.order_turn != DAT_00895819) {
        if (((byte)level_flags_2 & 2) != 0) {
          iVar6 = (int)player_tribe;
          game_state.order_packets[iVar6].field_0xe = 0;
          if ((game_state.order_turn & 0x1f) == 0) {
            game_state.order_packets[iVar6].field_0xe = (undefined1)game_state.random;
          }
          else {
            game_state.order_packets[iVar6].field_0xe = 0;
          }
        }
        FUN_00414810();
      }
      DAT_00895819 = game_state.order_turn;
      iVar6 = FUN_00414a20(0x89d18c,game_state.order_turn);
      if ((iVar6 != 0) && (found = true, ((byte)level_flags_2 & 2) != 0)) {
        FUN_00414f20();
      }
    }
    else {
      if (((byte)level_flags_2 & 2) != 0) {
        iVar6 = (int)player_tribe;
        game_state.order_packets[iVar6].field_0xe = 0;
        if ((game_state.order_turn & 0x1f) == 0) {
          game_state.order_packets[iVar6].field_0xe = (undefined1)game_state.random;
        }
        else {
          game_state.order_packets[iVar6].field_0xe = 0;
        }
      }
      iVar16 = 0;
      pbVar9 = &game_state.order_packets[0].command;
      iVar6 = (int)player_tribe;
      do {
        if (iVar16 != iVar6) {
          *pbVar9 = 0;
        }
        pbVar9 = pbVar9 + 0xf;
        iVar16 = iVar16 + 1;
      } while (pbVar9 < &game_state.tribes[0].field_0xc);
      uVar15 = 0;
      FUN_00414610();
      last_seen = ms_array;
      // MLDPlay::GetPlayerInfo, through the import table
      (*(void __attribute__((thiscall)) (**)(uint,T_struct_g2 *))0x00d0c970)(mldplay_ptr,struct_g2_ARRAY_00894cfe);
      player = struct_g2_ARRAY_00894cfe;
      FUN_00416550();
      do {
        if (((DAT_00894e26[uVar15] != '\0') && ((*(byte *)player & 0xf) == 0)) ||
           ((DAT_00894cf5 != uVar15 &&
            (now = (*(ulong __attribute__((thiscall)) (**)(uint))0x00d0c98c)(mldplay_ptr), *last_seen + 60000 <= now)))) {
          iVar6 = 0;
          do {
            if (DAT_008956ab[iVar6] == uVar15) {
              game_state.order_packets[iVar6].command = 0x1c;
              game_state.order_packets[iVar6].arg1 = 4;
              break;
            }
            iVar6 = iVar6 + 1;
          } while (iVar6 < 4);
        }
        last_seen = last_seen + 1;
        player = player + 1;
        uVar15 = uVar15 + 1;
      } while (player < struct_g1_ARRAY_00894da6);
      player = struct_g2_ARRAY_00894cfe;
      iVar6 = 0;
      do {
        bVar2 = *(byte *)player;
        player = player + 1;
        DAT_00894e26[iVar6] = bVar2 & 0xf;
        iVar6 = iVar6 + 1;
      } while (player < struct_g1_ARRAY_00894da6);
      FUN_004142c0(game_state.order_turn);
      if ((PART(level_flags_1,2,1) & 0x80) != 0) {
        FUN_004162f0();
      }
      if (((byte)level_flags_2 & 2) != 0) {
        FUN_00414f20();
      }
      found = true;
      FUN_004143c0();
    }
    if (!found) {
      return '\0';
    }
    poVar11 = tribe_commands;
    iVar6 = 4;
    do {
      poVar11->packet_waiting = 0;
      sVar10 = poVar11->read_index + 1;
      poVar11->read_index = sVar10;
      if (99 < sVar10) {
        poVar11->read_index = 0;
      }
      poVar11 = poVar11 + 1;
      iVar6 = iVar6 + -1;
    } while (iVar6 != 0);
    complete = '\x01';
  }
  game_state.order_turn = game_state.order_turn + 1;
  return complete;
}
