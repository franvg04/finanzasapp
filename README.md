# Finanzas (Amplify Gen 2)

## Probar en local
1. Abrí una terminal en esta carpeta (la que contiene package.json).
2. npm install
3. npx ampx sandbox   (crea el backend de prueba en tu cuenta de AWS y genera amplify_outputs.json)
4. En otra terminal: npm run dev

## Publicar en AWS Amplify Hosting
1. Subir el proyecto a GitHub.
2. Consola de AWS > Amplify > Create app > conectar el repositorio.
3. Amplify despliega backend (Cognito + DynamoDB) y frontend.
