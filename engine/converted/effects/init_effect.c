#include "../original.h"

// 00509c10
/* Set up an effect by model */

void init_effect(T_object *object)

{
  uint uVar1;
  ushort uVar2;
  undefined2 uVar3;
  int iVar4;
  byte *pbVar5;
  byte bVar6;

  init_effect_base(object);
  switch(object->model) {
  case 1:
    init_blast_wave(object);
    return;
  case 2:
    set_object_model(&object->sprite,8,0);
    put_object_on_ground(object);
    object->flags2 = object->flags2 & 0xefffffff;
    object->height = object->height + 0x40;
    change_object_state(object,2);
    init_shrinking_ring(object,global_palette_indexes,7,0x10,2,-2);
    return;
  case 3:
    init_spell_trail(object);
    return;
  case 4:
    init_shot_trail(object);
    return;
  case 5:
    change_object_state(object,6);
    return;
  case 6:
    *(undefined2 *)&object->field_0x6c = 8;
    change_object_state(object,0xc);
    return;
  case 7:
    place_reincarnation_stone(object);
    return;
  case 8:
    init_reincarnation_wave(object);
    return;
  case 9:
    create_spark_burst(object);
    return;
  case 10:
    init_fireball_trail(object);
    return;
  case 0xb:
    init_spark_sphere(object);
    return;
  case 0xc:
    change_object_state(object,0xd);
    *(undefined2 *)&object->field_0x6c = 0;
    play_sound(object,0xa8,0);
    return;
  case 0xd:
    change_object_state(object,0xe);
    return;
  case 0xe:
    knock_building_stage(object);
    return;
  case 0xf:
    change_object_state(object,0x10);
    *(undefined2 *)&object->field_0x6c = 0xa0;
    uVar3 = anchor_to_cell(&object->x);
    *(undefined2 *)&object->field_0x72 = uVar3;
    return;
  case 0x10:
    init_hypnotise(object);
    return;
  case 0x11:
    init_lightning_strike(object);
    return;
  case 0x12:
    init_swamp(object);
    return;
  case 0x13:
    init_angel_spell(object);
    return;
  case 0x14:
    init_tornado(object);
    return;
  case 0x15:
    init_swarm(object);
    return;
  case 0x16:
    change_object_state(object,0x17);
    *(short *)&object->field_0x6c = (short)firestorm_turns;
    uVar2 = object->y;
    *(ushort *)&object->field_0x72 = object->x;
    *(ushort *)&object->field_0x74 = uVar2;
    return;
  case 0x17:
    change_object_state(object,0x18);
    *(undefined2 *)&object->field_0x6c = 0x40;
    return;
  case 0x18:
    change_object_state(object,0x19);
    *(undefined2 *)&object->field_0x6c = 0;
    play_sound(object,0xab,0);
    play_sound(object,0x29,0);
    return;
  case 0x1a:
    init_earthquake(object);
    return;
  case 0x1b:
    set_object_model(&object->sprite,0x1a,0);
    object->state = 0x43;
    put_object_on_ground(object);
    object->flags2 = object->flags2 & 0xefffffff;
    object->height = object->height + 0x32;
    return;
  case 0x1c:
    impact_firestorm(object);
    return;
  case 0x1d:
    change_object_state(object,0x1d);
    put_object_on_ground(object);
    object->flags2 = object->flags2 & 0xefffffff;
    set_object_model(&object->sprite,0x1e,0x442);
    *(undefined2 *)&object->field_0x6c = 0x40;
    add_terrain_light(object,4,4,0);
    return;
  case 0x1e:
    change_object_state(object,0x1e);
    *(undefined2 *)&object->field_0x6c = 0;
    uVar1 = game_state.random;
    object->field_0x76 = 9;
    *(uint *)&object->field_0x72 = uVar1;
    play_sound(object,0xa2,0);
    return;
  case 0x1f:
    init_flatten(object);
    return;
  case 0x20:
    object->flags2 = object->flags2 | 0x4000;
    return;
  case 0x22:
    init_lava_spread(object);
    return;
  case 0x23:
    remove_object(object);
    return;
  case 0x24:
    change_object_state(object,0x23);
    return;
  case 0x26:
    change_object_state(object,0x24);
    put_object_on_ground(object);
    object->flags2 = object->flags2 & 0xefffffff;
    set_object_model(&object->sprite,0x1e,1099);
    *(undefined2 *)&object->field_0x6c = 9;
    play_sound(object,0xb2,0);
    add_terrain_light(object,4,4,0);
    return;
  case 0x27:
    change_object_state(object,0x25);
    put_object_on_ground(object);
    object->flags2 = object->flags2 & 0xefffffff;
    set_object_model(&object->sprite,0x1f,0x454);
    *(undefined2 *)&object->field_0x6c = 0xc;
    play_sound(object,0xb2,0);
    add_terrain_light(object,4,4,0);
    return;
  case 0x28:
    init_hot_ground(object);
    return;
  case 0x29:
    raise_vehicle_to_ground(&object->x);
    change_object_state(object,0xb);
    set_object_model(&object->sprite,0x22,0x470);
    object->palette = 4;
    *(undefined2 *)&object->field_0x6c = 1;
    object->speed = 0;
    return;
  case 0x2a:
    init_bolt_segment(object);
    return;
  case 0x2b:
    init_dust_or_splash(object);
    return;
  case 0x2c:
    raise_lower_land(object);
    return;
  case 0x2d:
    raise_lower_land(object);
    return;
  case 0x2e:
    init_hill(object);
    return;
  case 0x2f:
    init_valley(object);
    return;
  case 0x30:
    plant_trees(object);
    return;
  case 0x31:
    init_rise(object);
    return;
  case 0x32:
    init_dip(object);
    return;
  case 0x33:
    init_effect_51(object);
    return;
  case 0x34:
    clear_effect_cell(object);
    return;
  case 0x35:
    place_shaman(object);
    return;
  case 0x36:
    place_wild_people(object);
    return;
  case 0x37:
    init_spell_trail(object);
    return;
  case 0x38:
    init_blast_wave(object);
    *(undefined4 *)&object->field_0x6c = 0x100;
    change_object_state(object,0x2b);
    return;
  case 0x39:
    iVar4 = calc_point_height(object->x,object->y);
    object->height = (short)iVar4;
    change_object_state(object,0x2c);
    set_object_model(&object->sprite,0x26,0x630);
    uVar1 = object->flags3;
    object->speed = 0;
    object->flags3 = uVar1 | 0x100;
    object->flags3 = uVar1 | 0x300;
    return;
  case 0x3a:
    iVar4 = calc_point_height(object->x,object->y);
    object->height = (short)iVar4;
    change_object_state(object,0x2d);
    set_object_model(&object->sprite,0x2d,0x4d8);
    *(undefined2 *)&object->field_0x6c = 8;
    object->speed = 0;
    *(undefined2 *)&object->field_0x72 = 0;
    return;
  case 0x3b:
    iVar4 = calc_point_height(object->x,object->y);
    object->height = (short)iVar4;
    change_object_state(object,0x2e);
    set_object_model(&object->sprite,0x2c,0x4f0);
    *(undefined2 *)&object->field_0x6c = 0x10;
    object->speed = 0;
    *(undefined2 *)&object->field_0x72 = 0;
    return;
  case 0x3c:
    iVar4 = calc_point_height(object->x,object->y);
    object->height = (short)iVar4;
    change_object_state(object,0x2f);
    set_object_model(&object->sprite,0x2c,0x508);
    *(undefined2 *)&object->field_0x6c = 0x10;
    object->speed = 0;
    return;
  case 0x3d:
    iVar4 = calc_point_height(object->x,object->y);
    object->height = (short)iVar4;
    change_object_state(object,0x30);
    set_object_model(&object->sprite,0x2e,0x50e);
    *(undefined2 *)&object->field_0x6c = 6;
    object->speed = 0;
    return;
  case 0x3e:
    change_object_state(object,0x31);
    put_object_on_ground(object);
    object->flags2 = object->flags2 & 0xefffffff;
    set_object_model(&object->sprite,0x27,0x49c);
    *(undefined2 *)&object->field_0x6c = 0xe;
    play_sound(object,0xb2,0);
    add_terrain_light(object,4,4,0);
    return;
  case 0x3f:
    change_object_state(object,0x32);
    put_object_on_ground(object);
    object->flags2 = object->flags2 & 0xefffffff;
    set_object_model(&object->sprite,0x28,0x4aa);
    *(undefined2 *)&object->field_0x6c = 0x10;
    play_sound(object,0xb2,0);
    add_terrain_light(object,4,4,0);
    return;
  case 0x40:
    iVar4 = calc_point_height(object->x,object->y);
    object->height = (short)iVar4;
    change_object_state(object,0x33);
    set_object_model(&object->sprite,0x29,0x500);
    *(undefined2 *)&object->field_0x6c = 8;
    object->speed = 0;
    return;
  case 0x41:
    init_water_splash(object);
    return;
  case 0x42:
    change_object_state(object,0x35);
    set_object_model(&object->sprite,0x2c,0x4c8);
    *(undefined2 *)&object->field_0x6c = 0x10;
    object->speed = 0;
    return;
  case 0x43:
    change_object_state(object,0x36);
    set_object_model(&object->sprite,0x2b,0x4ba);
    object->palette = 1;
    *(undefined2 *)&object->field_0x6c = 0xe;
    object->speed = 0;
    return;
  case 0x44:
    init_smoke_trail(object);
    return;
  case 0x45:
    init_angel_hole(object);
    return;
  case 0x46:
    init_beam_light(object);
    return;
  case 0x47:
    iVar4 = calc_point_height(object->x,object->y);
    object->height = (short)iVar4;
    change_object_state(object,0x3a);
    set_object_model(&object->sprite,0x2f,0x508);
    *(undefined2 *)&object->field_0x6c = 4;
    object->speed = 0;
    return;
  case 0x48:
    change_object_state(object,0x3b);
    put_object_on_ground(object);
    object->field_0x74 = 2;
    object->height = 0x800;
    *(undefined2 *)&object->field_0x6c = 0;
    *(undefined2 *)&object->field_0x72 = 0x100;
    return;
  case 0x49:
    init_convert_wild(object);
    return;
  case 0x4a:
    init_hut_smoke(object);
    return;
  case 0x4b:
    init_hut_smoke(object);
    return;
  case 0x4c:
    init_building_smoke(object);
    return;
  case 0x4d:
    bVar6 = 0;
    pbVar5 = (byte *)take_creation_args(object);
    if (pbVar5 != (byte *)0x0) {
      bVar6 = *pbVar5;
    }
    object->substate = bVar6;
    *(undefined2 *)&object->field_0x70 = 7;
    change_object_state(object,0x3f);
    return;
  case 0x4e:
    init_blast_wave(object);
    object->field_0x7d = 1;
    return;
  case 0x4f:
    object->flags2 = object->flags2 | 0x4000;
    *(undefined2 *)&object->field_0x6c = 0;
    set_object_model(&object->sprite,0x1f,0x559);
    change_object_state(object,0x40);
    return;
  case 0x50:
    remove_object(object);
    return;
  case 0x51:
    change_object_state(object,0x42);
    return;
  case 0x52:
    center_in_cell(&object->x);
    change_object_state(object,0x44);
    *(undefined2 *)&object->field_0x6c = 0;
    return;
  case 0x53:
    *(undefined2 *)&object->field_0x6c = 0;
    *(undefined2 *)&object->field_0x70 = 0x40;
    change_object_state(object,0x45);
    return;
  case 0x54:
    init_random_sprite_effect(object);
    return;
  case 0x55:
    init_drifting_trail(object);
    return;
  case 0x56:
    init_armageddon(object);
    return;
  case 0x57:
    center_in_cell(&object->x);
    change_object_state(object,0x48);
    *(undefined2 *)&object->field_0x6c = 0;
    return;
  case 0x58:
    center_in_cell(&object->x);
    change_object_state(object,0x49);
    *(undefined2 *)&object->field_0x6c = 0;
    return;
  case 0x59:
    init_store_island(object);
    return;
  case 0x5a:
    init_rising_island(object);
    return;
  case 0x5b:
    init_angel_statue(object);
    return;
  case 0x5c:
    change_object_state(object,0x4d);
    return;
  case 0x5d:
    init_effect_93(object);
  }
  return;
}
