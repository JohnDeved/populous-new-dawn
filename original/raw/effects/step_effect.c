#include "../original.h"

// 0050a750
/* Per-turn effect visit (large switch over states) */

void step_effect(T_object *object)

{
  short *turns_left = (short *)&object->field_0x6c;
  int count;
  int i;
  struct { T_cell *cell; ushort place, unused; } around [9];

  switch(object->state) {
  case 1:
    step_blast_wave(object);
    return;
  case 2:
    step_shrinking_ring(object);
    return;
  case 3:
    step_spell_trail(object);
    return;
  case 4:
    move_effect(object);
    *turns_left = *turns_left + -1;
    if (*turns_left < 1) {
      delete_object(object);
    }
    return;
  case 5:
    step_spell_trail(object);
    return;
  case 6:
    step_burn_cell(object);
    return;
  case 7:
    step_reincarnation_wave(object);
    return;
  case 9:
    step_spell_trail(object);
    return;
  case 0xa:
    step_spark_sphere(object);
    return;
  case 0xb:
    if ((*(ushort *)&object->field_0x6e != 0) &&
        (live_object(*(ushort *)&object->field_0x6e) == (T_object *)0x0)) {
      remove_object(object);
    }
    return;
  case 0xc:
    sink_cell(object);
    return;
  case 0xd:
    step_ghost_army(object);
    return;
  case 0xe:
    count = affect_nearest_targets
                      (object->tribe,&object->x,invisibility_people,3,invisibility_applies,
                       apply_invisibility);
    if (0 < count) {
      play_sound(object,0x31,0);
    }
    remove_object(object);
    return;
  case 0xf:
    step_earthquake(object);
    return;
  case 0x10:
    step_volcano(object);
    return;
  case 0x11:
    step_hypnotise(object);
    return;
  case 0x12:
    strike_lightning(object);
    return;
  case 0x13:
    step_swamp(object);
    return;
  case 0x14:
    step_angel_spell(object);
    return;
  case 0x15:
    step_tornado(object);
    return;
  case 0x16:
    step_swarm(object);
    return;
  case 0x17:
    step_firestorm(object);
    return;
  case 0x18:
    step_erosion(object);
    return;
  case 0x19:
    step_land_bridge(object);
    return;
  case 0x1d:
    object->flags4 = object->flags4 & 0xffbfffff;
    if ((object->flags2 & 4) != 0) {
      put_object_on_ground(object);
      object->flags2 = object->flags2 & 0xfffffffb;
    }
    if (-1 < *turns_left) {
      *turns_left = *turns_left + -1;
      if (*turns_left < 1) {
        delete_object(object);
      }
    }
    return;
  case 0x1e:
    step_lightning_bolt(object);
    return;
  case 0x1f:
    step_flatten(object);
    return;
  case 0x21:
    step_lava_spread(object);
    return;
  case 0x23:
    step_raise_lower_cell(object);
    return;
  case 0x26:
    step_hot_ground(object);
    return;
  case 0x29:
    step_land_shape(object);
    return;
  case 0x2b:
    step_cell_blast(object);
    return;
  case 0x2c:
    step_carried_leaves(object);
    return;
  case 0x2d:
    step_conversion_flash(object);
    return;
  case 0x2e:
    step_conversion_flash(object);
    return;
  case 0x34:
    if (((uint)object->counter * 3 == 0) && ((char)terrain_supports_person(&object->x) != 0)) {
      delete_object(object);
      return;
    }
    count_down_effect(object);
    return;
  case 0x38:
    step_angel_hole(object);
    return;
  case 0x39:
    step_beam_light(object);
    return;
  case 0x3b:
    step_angel_beam(object);
    return;
  case 0x3c:
    step_convert_wild(object);
    return;
  case 0x3d:
    step_hut_smoke(object);
    return;
  case 0x3e:
    step_building_smoke(object);
    return;
  case 0x3f:
    step_sink_stones(object);
    return;
  case 0x40:
    if (0 < *turns_left) {
      put_object_on_ground(object);
      if ((object->frame_time == 0) || (0x3b < (ushort)object->frame_time)) {
        object->render_flags |= 0x10;
      }
      *turns_left = *turns_left + -1;
      if (*turns_left < 1) {
        remove_object(object);
      }
    }
    return;
  case 0x41:
    remove_object(object);
    return;
  case 0x42:
    if (((byte)level_flags & 4) != 0) {
      neighbour_cells(&object->x,(int *)around);
      for (i = 0; i < 9; i = i + 1) {
        reveal_cells(2,around[i].place);
      }
    }
    remove_object(object);
    return;
  case 0x43:
    step_insect(object);
    return;
  case 0x44:
    affect_nearest_targets(object->tribe,&object->x,shield_people,3,shield_applies,apply_shield);
    remove_object(object);
    return;
  case 0x45:
    step_dock_lane(object);
    return;
  case 0x47:
    step_armageddon_arena(object);
    return;
  case 0x48:
    affect_nearest_targets
              (object->tribe,&object->x,bloodlust_people,3,bloodlust_applies,apply_bloodlust);
    remove_object(object);
    return;
  case 0x49:
    step_teleport(object);
    return;
  case 0x4a:
    store_island(object);
    return;
  case 0x4c:
    step_angel_statue(object);
    return;
  case 0x4d:
    if (object->tribe != -1) {
      fill_spells(game_state.tribes + object->tribe);
    }
    delete_object(object);
    return;
  case 0x4e:
    step_effect_93(object);
    return;
  case 8:
  case 0x1c:
  case 0x24:
  case 0x25:
  case 0x27:
  case 0x28:
  case 0x2a:
  case 0x2f:
  case 0x30:
  case 0x31:
  case 0x32:
  case 0x33:
  case 0x35:
  case 0x36:
  case 0x37:
  case 0x3a:
    count_down_effect(object);
    return;
  }
}
