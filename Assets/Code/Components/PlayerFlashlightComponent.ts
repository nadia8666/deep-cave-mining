export default class PlayerFlashlightComponent extends AirshipBehaviour {
    public Level: number = 0
    public Radius: number = 1
    public Root: GameObject
    public Light: Light

    override Start() {
        this.UpdateLight()
    }

    @Client()
    override Update() {
        const Camera = GameObject.FindWithTag("MainCamera").transform.parent

        if (Camera) {
            this.Root.transform.position = Camera.position
            this.Root.transform.rotation = Camera.rotation
        }
    }

    public UpdateLight() {
        this.Light.gameObject.SetActive(this.Level > 0)
        this.Light.range = 30 * this.Level
        this.Light.intensity = this.Level * 1.125 
        this.Light.spotAngle = this.Radius * 25
        this.Light.innerSpotAngle = this.Light.spotAngle * .65
        this.Light.color
    }
}