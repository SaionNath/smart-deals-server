const express = require('express');
const cors = require("cors");
require('dotenv').config()
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const app = express();
const port = process.env.PORT || 5000;

const admin = require("firebase-admin");

const serviceAccount = require("./smart-deals-projects-firebase-admin-sdk.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

//middleware
app.use(cors());
app.use(express.json());

const logger = (req, res, next) => {
  next();
}

const verifyFireBase = async(req, res, next) => {
  const authorization = req.headers.authorization;
  console.log('In the authrization', req.headers.authorization);
  if(!authorization) {
    return res.status(401).send({message: 'Unauthorizes access'});
  }
  const token = req.headers.authorization.split(' ')[1];
  if(!token) {
    return res.status(401).send({message: 'Unauthorizes access'});
  }
  try{
    const userInfo = await admin.auth().verifyIdToken(token)
    req.token_email = userInfo.email;
    console.log('After token validation:', userInfo)
    next();
  }
  catch{
    return res.status(401).send({message: 'Unauthorizes access'});
  }
  
}

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.ulrflcx.mongodb.net/?appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

app.get("/", (req, res) => {
  res.send("smart deals server is running");
});

async function run() {
  try{
    await client.connect();
    console.log('Database connected successfully');
    
    const db = client.db("smart_db");
    const productCollection = db.collection("products");
    const bidsCollection = db.collection("bids");
    const userCollection = db.collection("user");

    app.post("/users", async (req, res) => {
      const newUser = req.body;

      const email = req.body.email;
      const query = {email: email}
      const existinguser = await userCollection.findOne(query);
      if (existinguser) {
        res.send({message: 'user already exist'})
      }
      else{ 
        const result = await userCollection.insertOne(newUser);
        res.send(result)
      }
    })
    
    app.get('/products', async (req, res) => {
      console.log(req.query);
      const email = req.query.email;
      const query = {}
      if(email){
        query.email = email;
      }
      
      const cursor = productCollection.find(query);
      // const cursor = productCollection.find().sort({ created_at: 1 }).limit(6);
      const result = await cursor.toArray();
      res.send(result);
    });

    app.get('/products/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id)};
      const result = await productCollection.findOne(query);
      res.send(result);
    });

    app.post('/products', verifyFireBase, async (req, res) => {
      console.log("headers in the post:", req.headers);
      const newProduct = req.body;
      const result = await productCollection.insertOne(newProduct);
      res.send(result);
    });

    app.get('/latest_product', async (req, res) => {
      const cursor = productCollection.find().sort({created_at: -1}).limit(6);
      const result = await cursor.toArray();
      res.send(result);
    })
    
    app.patch('/products/:id', async (req, res) => {
      const id = req.params.id;
      const updateProduct = req.body;
      const query = { _id: new ObjectId(id)};
      const update = {
        $set: {
          name: updateProduct.name,
          price: updateProduct.price
        }
      }
      const result = await productCollection.updateOne(query, update);
      res.send(result);
    })

    app.delete('/products/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id)};
      const result = await productCollection.deleteOne(query);
      res.send(result);
    });

    //bids related api
    app.get('/bids', logger, verifyFireBase, async (req, res) => {
      console.log(req.query);
      const email = req.query.email;
      const query = {}
      if(email){
        if(email !== req.token_email){
          return res.status(403).send({message: 'Forbiden access'})
        }
        query.buyer_email = email;
      }
      const cursor = bidsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    });

    app.get('/products/bids/:productId', async (req, res) => {
      const productId = req.params.productId;
      const query = {product: productId};
      const cursor = bidsCollection.find(query).sort({buyer_bid: -1});
      const result = await cursor.toArray();
      res.send(result);
    })

    app.post('/bids', async (req, res) => {
      const newbid = req.body;
      const result = await bidsCollection.insertOne(newbid);
      res.send(result);
    });

    app.delete('/bids/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id)};
      const result = await bidsCollection.deleteOne(query);
      res.send(result);
    });

    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  }
  finally{

  }
}

run().catch(console.dir)

app.listen(port, () => {
  console.log(`Smart server is running now on port ${port}`);
});

// client.connect()
//     .then(() => {
//       app.listen(port, () => {
//       console.log(`Smart server is running on port ${port}`);
//     });
//     })
//     .catch(console.dir)