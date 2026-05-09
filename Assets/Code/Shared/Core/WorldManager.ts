import { Data, DataTemplate } from "Code/Shared/Core/Data"
import { Remotes } from "Code/Shared/Core/Remotes"
import { Airship } from "@Easy/Core/Shared/Airship"
import { Player } from "@Easy/Core/Shared/Player/Player"
import { Registry } from "../Common/Registry"
import { Asset } from "@Easy/Core/Shared/Asset"
import BlockBreakComponent from "Code/Components/BlockBreakComponent"
import { deepCopy } from "@Easy/Core/Shared/Util/ObjectUtils"
import { Game } from "@Easy/Core/Shared/Game"
import StructuralProviderComponent, { StrutInfo } from "Code/Components/StructuralProviderComponent"
import { LoadAsset } from "../Common/LoadAsset"

enum OreRarity {
    Stone,
    Common,
    Uncommon,
    Rare,
    Legendary,
    Mythic
}

interface Ore {
    ID: string,
    Rarity: OreRarity,
    IsResource?: boolean,
    MaxVein?: number
}

export const Ores = {
    // Stone
    Stone: { ID: "@Easy/VoxelWorld:Stone", Rarity: OreRarity.Stone },

    // Common
    Darkstone: { ID: "@Easy/VoxelWorld:Rock", Rarity: OreRarity.Common },
    Tuff: { ID: "@Easy/VoxelWorld:Rock", Rarity: OreRarity.Common },
    Rock: { ID: "@Easy/VoxelWorld:Rock", Rarity: OreRarity.Common },
    Lead: { ID: "@Inkyaker/Blocks:Lead", Rarity: OreRarity.Common, IsResource: true, MaxVein: 6 },

    // Uncommon
    Copper: { ID: "@Inkyaker/Blocks:Copper", Rarity: OreRarity.Uncommon, IsResource: true, MaxVein: 3 },
    Zinc: { ID: "@Inkyaker/Blocks:Zinc", Rarity: OreRarity.Uncommon, IsResource: true, MaxVein: 2 },

    // Rare
    Iron: { ID: "@Inkyaker/Blocks:Iron", Rarity: OreRarity.Rare, IsResource: true, MaxVein: 4 },
    Tungsten: { ID: "@Inkyaker/Blocks:Tungsten", Rarity: OreRarity.Rare, IsResource: true, MaxVein: 2 },

    // Legendary
    Gold: { ID: "@Inkyaker/Blocks:Gold", Rarity: OreRarity.Legendary, IsResource: true, MaxVein: 4 },
    Tin: { ID: "@Inkyaker/Blocks:Tin", Rarity: OreRarity.Legendary, IsResource: true, MaxVein: 4 },

    // Mythic
    Platinum: { ID: "@Inkyaker/Blocks:Platinum", Rarity: OreRarity.Mythic, IsResource: true, MaxVein: 2 },
} as const satisfies { [Index: string]: Ore }

// faster method
const ValidResources = new Map<number, string>()

const VoxelHardness = {
    Stone: 2,

    Darkstone: 4,
    Tuff: 4,
    Rock: 4,
    Lead: 2,

    Copper: 3,
    Zinc: 3,

    Iron: 5,
    Tungsten: 8,

    Gold: 2,
    Tin: 1,

    Platinum: 4,
}

const RaritiesSurface = [1, 1 / 1000, 1 / 5000, 1 / 10000, 0, 0]//[1000, 10, 2, 1, 0, 0]
const RaritiesDeep = [1, 1 / 15, 1 / 20, 1 / 30, 1 / 40, 1 / 100]//[100, 75, 65, 50, 25, 10]

const GlobalList: Ore[] = []

for (const [_, Ore] of pairs(Ores)) {
    GlobalList.push(Ore)
}

const RNG = new Random()

interface VoxelData {
    Health: number
    MaxHealth: number
    Prefab: GameObject
}

@AirshipComponentMenu("Shared/World Manager")
export default class WorldManager extends AirshipSingleton {
    public World: VoxelWorld
    public Chunks = new Map<Vector3, boolean>()
    public DataMap = new Map<Vector3, VoxelData>()
    public HasGenerated = false
    public Struts = new Map<Vector3, StrutInfo>()

    override Start() {
        for (const [Index, Ore] of pairs(Ores)) {
            if (!(Ore as Ore).IsResource) { continue }

            ValidResources.set(this.NumID(Ore), Index)
        }
    }

    // Voxel management
    public WriteVoxel(Position: Vector3, Material: number) {
        this.World.WriteVoxelAt(Position, Material, true)

        if (Game.IsServer() && !Game.IsClient()) {
            Remotes.Voxel.SetBlock.server.FireClients(Airship.Players.GetPlayers(), Position, Material)
        }
    }

    public WriteArea(WorkArray: Vector3[], MaterialsArray: number[]) {
        this.World.WriteVoxelGroupAt(WorkArray, MaterialsArray, true)

        if (Game.IsServer() && !Game.IsClient()) {
            const Chunks = this.ChunkifyRequest(WorkArray, MaterialsArray)

            for (const [_, Chunk] of pairs(Chunks)) {
                Remotes.Voxel.FillRegion.server.FireClients(Airship.Players.GetPlayers(), Chunk.Voxels, Chunk.Materials)
            }
        }
    }

    // Network methods
    public BindEvents() {
        const [Server, Client] = [Game.IsServer(), Game.IsClient()]

        if (Client && !Server) {
            Remotes.Voxel.FillRegion.client.OnServerEvent((WorkArray, MaterialsArray) => {
                while (this.World.loadingStatus !== LoadingStatus.Loaded) {
                    task.wait()
                }

                this.World.WriteVoxelGroupAt(WorkArray, MaterialsArray, false)

                for (const [_, Position] of pairs(WorkArray)) {
                    const Key = this.ToChunkKey(Position)

                    if (!this.Chunks.get(Key)) {
                        this.Chunks.set(Key, true)
                    }
                }
            })

            Remotes.Voxel.SetBlock.client.OnServerEvent((Position, Material) => {
                while (this.World.loadingStatus !== LoadingStatus.Loaded) {
                    task.wait()
                }

                this.World.WriteVoxelAt(Position, Material, false)
            })
        }

        if (Server && !Client) {
            Remotes.Voxel.GetState.server.OnClientEvent((Player) => {
                this.GetWorldState(Player)
            })
        }
    }

    public GetWorldState(Source: Player) {
        const WorkArray: Vector3[] = []
        const MaterialsArray: number[] = []

        for (const [Key] of pairs(this.Chunks)) {
            const Origin = Key.mul(16)

            this.CreateFilledCube(Origin, true, 16, (Position) => {
                const CurrentMaterial = this.World.ReadVoxelAt(Position)

                WorkArray.push(Position)
                MaterialsArray.push(CurrentMaterial)

                return false
            })
        }

        const Chunks = this.ChunkifyRequest(WorkArray, MaterialsArray)

        for (const [_, Chunk] of pairs(Chunks)) {
            Remotes.Voxel.FillRegion.server.FireClient(Source, Chunk.Voxels, Chunk.Materials)
        }
    }

    public ChunkifyRequest(WorkArray: Vector3[], MaterialsArray: number[]) {
        const Chunks = new Map<Vector3, { Voxels: Vector3[], Materials: number[] }>()

        for (const [Index, Position] of pairs(WorkArray)) {
            const Key = this.ToChunkKey(Position)
            const Material = MaterialsArray[Index - 1]
            let Chunk = Chunks.get(Key)

            if (!Chunk) {
                Chunk = { Voxels: [], Materials: [] }
                Chunks.set(Key, Chunk)
            }

            Chunk.Voxels.push(Position)
            Chunk.Materials.push(Material)
        }

        return Chunks
    }

    // Voxel utility methods
    public NumID(Ore: Ore) {
        return this.World.voxelBlocks.GetBlockIdFromStringId(Ore.ID)
    }

    public PositionInStart(Position: Vector3) {
        const [Min, Max] = [new Vector3(0, -1, -4), new Vector3(11, 9, 3)]

        return Position.x >= Min.x &&
            Position.y >= Min.y &&
            Position.z >= Min.z &&
            Position.x <= Max.x &&
            Position.y <= Max.y &&
            Position.z <= Max.z
    }

    public ToChunkKey(Position: Vector3) {
        let KeyX = Position.x >= 0 ? Position.x >> 4 : -(-(Position.x + 1) >> 4) - 1;
        let KeyY = Position.y >= 0 ? Position.y >> 4 : -(-(Position.y + 1) >> 4) - 1;
        let KeyZ = Position.z >= 0 ? Position.z >> 4 : -(-(Position.z + 1) >> 4) - 1;
        return new Vector3(KeyX, KeyY, KeyZ)
    }

    public GetOreWeights(Depth: number = 0) {
        return GlobalList.map((Ore) => {
            switch (Ore.Rarity) {
                case OreRarity.Stone:
                    return math.lerp(RaritiesSurface[0], RaritiesDeep[0], Depth)
                case OreRarity.Common:
                    return math.lerp(RaritiesSurface[1], RaritiesDeep[1], Depth)
                case OreRarity.Uncommon:
                    return math.lerp(RaritiesSurface[2], RaritiesDeep[2], Depth)
                case OreRarity.Rare:
                    return math.lerp(RaritiesSurface[3], RaritiesDeep[3], Depth)
                case OreRarity.Legendary:
                    return math.lerp(RaritiesSurface[4], RaritiesDeep[4], Depth)
                case OreRarity.Mythic:
                    return math.lerp(RaritiesSurface[5], RaritiesDeep[5], Depth)
            }
        })
    }

    public GetRandomOres(Size: number, Depth: number = 0) {
        const Weights = this.GetOreWeights(Depth)

        const Value = new Promise<number[]>((Resolve) => {
            const Materials = new Array<number>()

            const PerCycle = 512
            const TargetCycles = math.floor(Size / PerCycle)
            const Remainder = Size % PerCycle


            for (const GlobalCycles of $range(1, TargetCycles)) {
                task.spawn(() => {
                    const Amount = GlobalCycles === TargetCycles ? PerCycle + Remainder : PerCycle
                    for (const LocalCycles of $range(1, Amount)) {
                        const Index = ((GlobalCycles - 1) * PerCycle) + LocalCycles

                        Materials[Index - 1] = this.NumID(RNG.PickItemWeighted(GlobalList, Weights)[0])
                    }

                    if (GlobalCycles === TargetCycles) {
                        Resolve(Materials)
                    }
                })
            }
        }).expect()

        return Value
    }

    public GetNearbyStruts(Origin: Vector3) {
        const Nearby: StrutInfo[] = []

        for (const [Position, Data] of pairs(this.Struts)) {
            if (Position.sub(Origin).magnitude <= 16) {
                Nearby.push(Data)
            }
        }

        return Nearby
    }

    /**
     * Expand single block ores into veins
     */
    public ExpandOres(WorkArray: Vector3[], MaterialsArray: number[]) {
        const BlockPositions = new Map<Vector3, [number, number, Vector3]>()
        const OrePositions: Vector3[] = []

        for (const [Index, Material] of pairs(MaterialsArray)) {
            const Position = WorkArray[Index - 1]
            BlockPositions.set(Position, [Index, Material, Position])

            if (!ValidResources.get(Material)) { continue }

            OrePositions.push(Position)
        }

        let CopyMap = deepCopy(OrePositions)

        for (const Passes of $range(1, math.random(1, 5))) {
            OrePositions.clear()

            for (const [_, Position] of pairs(CopyMap)) {
                const Material = BlockPositions.get(Position)
                if (!Material) { continue }

                const MaterialID = ValidResources.get(Material[1])
                if (!MaterialID) { continue }

                const Origin = Material[2]
                const SurroundingBlocks = this.GetSurroundingBlocks(Position)
                const Ore = (Ores as { [index: string]: Ore })[MaterialID] as Ore & { MaxVein: number }

                for (const [_, Block] of pairs(SurroundingBlocks)) {
                    const RandomizedMaxDist = math.random(1, Ore.MaxVein)
                    if (Block.add(new Vector3(.5, .5, .5)).sub(Origin.add(new Vector3(.5, .5, .5))).magnitude > RandomizedMaxDist) { continue }

                    const ShouldTrigger = math.random(0, Passes) === 0

                    if (ShouldTrigger) {
                        const ExistingMaterial = BlockPositions.get(Block)
                        if (!ExistingMaterial) { continue }
                        if (ValidResources.get(ExistingMaterial[1])) { continue }

                        BlockPositions.set(Block, [ExistingMaterial[0], Material[1], Material[2]])

                        OrePositions.push(Block)
                        MaterialsArray[ExistingMaterial[0] - 1] = Material[1]
                    }
                }
            }

            CopyMap = deepCopy(OrePositions)
        }

        return MaterialsArray
    }

    public GetSurroundingBlocks(BlockPos: Vector3): Vector3[] {
        return [
            BlockPos.add(new Vector3(1, 0, 0)),
            BlockPos.add(new Vector3(-1, 0, 0)),
            BlockPos.add(new Vector3(0, 0, 1)),
            BlockPos.add(new Vector3(0, 0, -1)),
            BlockPos.add(new Vector3(0, 1, 0)),
            BlockPos.add(new Vector3(0, -1, 0)),
        ]
    }

    private Run(Async: boolean, ToExecute: () => void) {
        if (Async) {
            task.spawn(ToExecute)
        } else { ToExecute() }
    }

    // Generation methods
    public CreateFilledCube(Origin: Vector3 = Vector3.zero, Fill000: boolean, Size: number, CheckCallback?: (Position: Vector3) => boolean, ShouldSetChunks: boolean = true, Async: boolean = true): Promise<Vector3[]> {
        const WorkArray: Vector3[] = []
        const [x, y, z] = [Origin.x, Origin.y, Origin.z]
        const Chunks = this.Chunks
        const GetKey = (Position: Vector3) => this.ToChunkKey(Position)

        //if (Fill000) {
        //    Size += 1
        //}

        return new Promise((Resolve) => {
            for (let X of $range(1, Size)) {
                this.Run(Async, () => {
                    for (let Z of $range(1, Size)) {
                        for (let Y of $range(1, Size)) {
                            let BlockPos = new Vector3(x + X, y + Y, z + Z)
                            if (Fill000) {
                                BlockPos = BlockPos.sub(new Vector3(1, 1, 1))
                            }

                            const Key = GetKey(BlockPos)

                            if (ShouldSetChunks && !Chunks.get(Key)) {
                                Chunks.set(Key, true)
                            }

                            if (CheckCallback ? CheckCallback(BlockPos) : true) {
                                WorkArray.push(BlockPos)
                            }
                        }

                        if (X === Size && Z === Size) {
                            Resolve(WorkArray)
                        }
                    }
                })
            }
        })
    }

    public LoadChunk(Key: Vector3, ToFill?: number[]) {
        const WorkArray = this.CreateFilledCube(Key.mul(16), true, 16, (BlockPos) => {
            return !this.PositionInStart(BlockPos)
        }).expect()

        this.WriteArea(WorkArray, ToFill ? ToFill : this.ExpandOres(WorkArray, this.GetRandomOres(WorkArray.size(), this.GetDepth(Key))))
    }

    // Keep track to work with threads better
    private NumWorms = 0
    public GenerateWorm(ModificationArray: Map<Vector3, number>, Position: Vector3, Direction: Quaternion, Radius: number) {
        this.NumWorms += 1

        let Ticks = 0
        while (Radius > 0) {
            const LocalRad = math.ceil(Radius) + 1
            const ShouldBranch = math.random(1, 25) === 1

            if (ShouldBranch && Radius > 1) {
                const [X, Y, Z] = [math.random(-1800, 1800) / 100, math.random(-1800, 1800) / 100, math.random(-1800, 1800) / 100]
                task.spawn(() => this.GenerateWorm(ModificationArray, Position, Direction.mul(Quaternion.Euler(X, Y, Z)), Radius))
            }

            const [X, Y, Z] = [math.random(-150, 150) / 50, math.random(-150, 150) / 50, math.random(-150, 150) / 50]
            Direction = Direction.mul(Quaternion.Euler(X, Y, Z))

            Position = Position.add(Direction.mul(Vector3.forward))

            const Cube = this.CreateFilledCube(Position.sub(new Vector3(LocalRad, LocalRad, LocalRad)), true, LocalRad * 2, (BlockPos) => {
                return BlockPos.add(new Vector3(.5, .5, .5)).sub(Position).magnitude <= LocalRad
            }, false).expect()

            for (const [_, Position] of pairs(Cube)) {
                ModificationArray.set(Position, 0)
            }

            Radius -= math.random(1, 25) / 500

            Ticks += 1

            if (Ticks % 16 === 0) { task.wait() }
        }
        this.NumWorms -= 1
    }

    public GenerateLevel() {
        const World = this.World
        const Size = 32

        while (World.loadingStatus !== LoadingStatus.Loaded) {
            task.wait()
        }

        this.Chunks.clear()
        for (const [_, Value] of pairs(this.DataMap)) {
            NetworkServer.Destroy(Value.Prefab)
        }
        this.DataMap.clear()

        this.World.FillSingleBlock()
        this.WriteVoxel(Vector3.zero, 0)

        let WorkArray = this.CreateFilledCube(new Vector3(-16, 0, -(Size / 2)), true, Size, (BlockPos) => {
            return !this.PositionInStart(BlockPos)
        }).expect()

        this.WriteArea(WorkArray, this.ExpandOres(WorkArray, this.GetRandomOres(WorkArray.size())))

        const WormArray = new Map<Vector3, number>()
        const Direction = Quaternion.Euler(0, -90, 0)

        const WormStart = new Vector3(0, 3, -.5)
        task.spawn(() => this.GenerateWorm(WormArray, WormStart, Direction, 2.75))

        while (this.NumWorms > 0) { task.wait(.25) }

        WorkArray.clear()

        for (const [Position] of pairs(WormArray)) {
            WorkArray.push(Position)
        }

        const Chunks = this.ChunkifyRequest(WorkArray, new Array<number>(WorkArray.size(), 0))
        for (const [Key, Chunk] of pairs(Chunks)) {
            const ToCheck = this.GetSurroundingBlocks(Key)
            ToCheck.push(Key)

            for (const [_, Key] of pairs(ToCheck)) {
                if (!this.Chunks.get(Key)) {
                    this.LoadChunk(Key)
                }
            }

            this.WriteArea(Chunk.Voxels, Chunk.Materials)

            task.wait()
        }

        this.HasGenerated = true
    }

    public GetDepth(BlockPos: Vector3) {
        return math.clamp01(-math.min(BlockPos.y, 0) / 18000)
    }

    public GetDanger(Position: Vector3) {
        const Distance = Position.mul(new Vector3(1, 0, 1)).magnitude
        const Depth = math.max(-Position.y, 0)
        const Struts = this.GetNearbyStruts(Position)

        let Danger = math.clamp01((Depth + (1.000001 ** Depth) + (Distance / 10)) / 38000)

        for (const [_, Data] of pairs(Struts)) {
            Danger -= Data.SupportStrength / 30
        }

        Danger = math.max(Danger, 0)

        return Danger
    }

    public BreakBlock(BlockPos: Vector3, BreakSound: AudioSource | undefined, Damage: number) {
        if (!this.HasGenerated) { return $tuple(undefined, undefined) }

        if (!this.Chunks.get(this.ToChunkKey(BlockPos))) { return $tuple(undefined, undefined) }

        const ExistingVoxel = this.World.GetVoxelAt(BlockPos)
        if (ExistingVoxel === 0) { return $tuple(undefined, undefined) }

        const OreID = this.World.voxelBlocks.GetStringIdFromBlockId(ExistingVoxel)
        const IsPrefab = OreID.find("@Inkyaker/Prefabs:") ? true : false

        let OreName

        if (!IsPrefab) {
            for (const [Name, Ore] of pairs(Ores)) {
                if (OreID === Ore.ID) { OreName = Name; break }
            }

            if (!OreName) { return $tuple(undefined, undefined) }
        }

        // Calculate ore damage
        let MaxHealth = IsPrefab ? 3 : VoxelHardness[OreName as keyof typeof VoxelHardness]
        let DataEntry = this.DataMap.get(BlockPos)
        const SkipData = Damage >= MaxHealth

        if (DataEntry || !SkipData) {
            if (!DataEntry) {
                DataEntry = {
                    Health: MaxHealth,
                    MaxHealth: MaxHealth,
                    Prefab: Instantiate(LoadAsset("Assets/Resources/Prefabs/BlockBreak.prefab"))
                }

                DataEntry.Prefab.transform.position = BlockPos.add(new Vector3(.5, .5, .5))
                NetworkServer.Spawn(DataEntry.Prefab)

                this.DataMap.set(BlockPos, DataEntry)
            }

            DataEntry.Health -= Damage

            const BreakComponent = DataEntry.Prefab.GetAirshipComponent<BlockBreakComponent>()
            if (BreakComponent) {
                BreakComponent.Progress = 1 - (DataEntry.Health / DataEntry.MaxHealth)
                BreakComponent.OnChange()

                if (!$CLIENT) {
                    const Identity = DataEntry.Prefab.GetComponent<NetworkIdentity>()
                    if (Identity) {
                        Remotes.Replication.UpdateBreakBlock.server.FireAllClients(Identity.netId, BreakComponent.Progress)
                    }
                }
            }

            if (DataEntry.Health > 0) { return $tuple(undefined, undefined) }

            this.DataMap.delete(BlockPos)
            NetworkServer.Destroy(DataEntry.Prefab)
        }

        // Load surrounding chunks
        new Promise((Resolve) => {
            const SurroundingBlocks = this.GetSurroundingBlocks(BlockPos)
            let [Finished, Size] = [0, SurroundingBlocks.size()]

            for (const [_, Position] of pairs(SurroundingBlocks)) {
                task.spawn(() => {
                    const Key = this.ToChunkKey(Position)

                    if (!this.Chunks.get(Key)) {
                        this.LoadChunk(Key)
                    }

                    Finished += 1
                })
            }

            while (!(Finished >= Size)) {
                task.wait()
            }

            Resolve(undefined)
        }).await()

        this.WriteVoxel(BlockPos, 0)

        if (BreakSound) {
            BreakSound.Play()
        }

        // Structural
        let Danger = this.GetDanger(BlockPos)
        const Failed = RNG.Number(0, 1) <= Danger

        if (Failed) {
            print(`structural failure at ${BlockPos}`)
        }

        // Get Resource/Prefab value
        if (ExistingVoxel !== 0) {
            for (const [Name, Ore] of pairs(Ores)) {
                if (Ore.ID === OreID && (Ore as Ore).IsResource) {
                    return $tuple(Name as keyof DataTemplate["Resources"], undefined)
                }
            }

            for (const [Name] of pairs(Registry.Items)) {
                if (`@Inkyaker/Prefabs:${Name}` === OreID) {
                    return $tuple(undefined, Name)
                }
            }
        }

        /*
        let StructuralLevel = 1 // TODO
        const Distance = math.floor(BlockPos.mul(new Vector3(1, 0, 1)).magnitude)
        */

        return $tuple(undefined, undefined)
    }
}