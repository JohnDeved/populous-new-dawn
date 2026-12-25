#include "../original.h"

// 0050a750
/* Per-turn effect visit (large switch over states) */

void step_effect(T_object *param_1)

{
  undefined2 uVar1;
  bool bVar2;
  T_object *object;
  char cVar3;
  short sVar4;
  int iVar5;
  undefined4 *puVar6;
  undefined1 local_48 [4];
  undefined4 local_44 [17];

  object = param_1;
  iVar5 = param_1->state - 1;
  switch(iVar5) {
  case 0:
    step_blast_wave(param_1);
    return;
  case 1:
    step_shrinking_ring(param_1);
    return;
  case 2:
    step_spell_trail(param_1);
    return;
  case 3:
    move_effect(param_1);
    sVar4 = *(short *)&object->field_0x6c + -1;
    *(short *)&object->field_0x6c = sVar4;
    if (sVar4 < 1) {
      delete_object(object);
      return;
    }
    break;
  case 4:
    step_spell_trail(param_1);
    return;
  case 5:
    step_burn_cell(param_1);
    return;
  case 6:
    step_reincarnation_wave(param_1);
    return;
  case 7:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 8:
    step_spell_trail(param_1);
    return;
  case 9:
    step_spark_sphere(param_1);
    return;
  case 10:
    if ((*(short *)&param_1->field_0x6e != 0) &&
       (iVar5 = live_object(CONCAT22((short)((uint)iVar5 >> 0x10),*(short *)&param_1->field_0x6e)),
       iVar5 == 0)) {
      remove_object(object);
      return;
    }
    break;
  case 0xb:
    sink_cell(param_1);
    return;
  case 0xc:
    step_ghost_army(param_1);
    return;
  case 0xd:
    iVar5 = affect_nearest_targets
                      (param_1->tribe,&param_1->x,invisibility_people,3,invisibility_applies,
                       apply_invisibility);
    if (0 < iVar5) {
      play_sound(object,0x31,0);
    }
    remove_object(object);
    return;
  case 0xe:
    step_earthquake(param_1);
    return;
  case 0xf:
    step_volcano(param_1);
    return;
  case 0x10:
    step_hypnotise(param_1);
    return;
  case 0x11:
    strike_lightning(param_1);
    return;
  case 0x12:
    step_swamp(param_1);
    return;
  case 0x13:
    step_angel_spell(param_1);
    return;
  case 0x14:
    step_tornado(param_1);
    return;
  case 0x15:
    step_swarm(param_1);
    return;
  case 0x16:
    step_firestorm(param_1);
    return;
  case 0x17:
    step_erosion(param_1);
    return;
  case 0x18:
    step_land_bridge(param_1);
    return;
  case 0x1b:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x1c:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((param_1->flags2 & 4) != 0) {
      put_object_on_ground(param_1);
      object->flags2 = object->flags2 & 0xfffffffb;
    }
    if ((-1 < *(short *)&object->field_0x6c) &&
       (sVar4 = *(short *)&object->field_0x6c + -1, *(short *)&object->field_0x6c = sVar4, sVar4 < 1
       )) {
      delete_object(object);
      return;
    }
    break;
  case 0x1d:
    step_lightning_bolt(param_1);
    return;
  case 0x1e:
    step_flatten(param_1);
    return;
  case 0x20:
    step_lava_spread(param_1);
    return;
  case 0x22:
    step_raise_lower_cell(param_1);
    return;
  case 0x23:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x24:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x25:
    step_hot_ground(param_1);
    return;
  case 0x26:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x27:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x28:
    step_land_shape(param_1);
    return;
  case 0x29:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x2a:
    step_cell_blast(param_1);
    return;
  case 0x2b:
    step_carried_leaves(param_1);
    return;
  case 0x2c:
    step_conversion_flash(param_1);
    return;
  case 0x2d:
    step_conversion_flash(param_1);
    return;
  case 0x2e:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x2f:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x30:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x31:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x32:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x33:
    bVar2 = false;
    if (((uint)param_1->counter * 3 == 0) &&
       (cVar3 = terrain_supports_person(&param_1->x), cVar3 != '\0')) {
      bVar2 = true;
    }
    if (!bVar2) {
      count_down_effect();
      return;
    }
    delete_object(object);
    return;
  case 0x34:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x35:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x36:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x37:
    step_angel_hole(param_1);
    return;
  case 0x38:
    step_beam_light(param_1);
    return;
  case 0x39:
    param_1->flags4 = param_1->flags4 & 0xffbfffff;
    if ((-1 < *(short *)&param_1->field_0x6c) &&
       (sVar4 = *(short *)&param_1->field_0x6c + -1, *(short *)&param_1->field_0x6c = sVar4,
       sVar4 < 1)) {
      delete_object(param_1);
      return;
    }
    break;
  case 0x3a:
    step_angel_beam(param_1);
    return;
  case 0x3b:
    step_convert_wild(param_1);
    return;
  case 0x3c:
    step_hut_smoke(param_1);
    return;
  case 0x3d:
    step_building_smoke(param_1);
    return;
  case 0x3e:
    step_sink_stones(param_1);
    return;
  case 0x3f:
    if (0 < *(short *)&param_1->field_0x6c) {
      put_object_on_ground(param_1);
      if ((object->frame_time == 0) || (0x3b < (ushort)object->frame_time)) {
        *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
      }
      sVar4 = *(short *)&object->field_0x6c + -1;
      *(short *)&object->field_0x6c = sVar4;
      if (sVar4 < 1) {
        remove_object(object);
        return;
      }
    }
    break;
  case 0x40:
    remove_object(param_1);
    return;
  case 0x41:
    if (((byte)level_flags & 4) != 0) {
      neighbour_cells(&param_1->x,local_48);
      puVar6 = local_44;
      do {
        uVar1 = *(undefined2 *)puVar6;
        puVar6 = puVar6 + 2;
        reveal_cells(2,uVar1);
      } while (puVar6 < &param_1);
    }
    remove_object(object);
    return;
  case 0x42:
    step_insect(param_1);
    return;
  case 0x43:
    affect_nearest_targets(param_1->tribe,&param_1->x,shield_people,3,shield_applies,apply_shield);
    remove_object(object);
    return;
  case 0x44:
    step_dock_lane(param_1);
    return;
  case 0x46:
    step_armageddon_arena(param_1);
    return;
  case 0x47:
    affect_nearest_targets
              (param_1->tribe,&param_1->x,bloodlust_people,3,bloodlust_applies,apply_bloodlust);
    remove_object(object);
    return;
  case 0x48:
    step_teleport(param_1);
    return;
  case 0x49:
    store_island(param_1);
    return;
  case 0x4b:
    step_angel_statue(param_1);
    return;
  case 0x4c:
    if (param_1->tribe != -1) {
      fill_spells(game_state.tribes + param_1->tribe);
    }
    delete_object(object);
    return;
  case 0x4d:
    step_effect_93(param_1);
  }
  return;
}
